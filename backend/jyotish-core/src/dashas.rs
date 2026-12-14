use chrono::NaiveDate;
#[cfg(not(target_arch = "wasm32"))]
use chrono::Utc;
use swisseph::CalendarType;

use crate::constants::{PLANET_NAMES, RASHI_LORD_IDX, RASHI_NAMES};
use crate::ephemeris::{birth_to_jd_ut, jd_to_local_datetime};
use crate::models::{
    ActiveDashaChain, BirthData, DashaPeriod, DashaSublevelRequest, DashaSublevelResponse,
    DashaSystemResult, PlanetPosition, ShadbalaEntry,
};

const DAYS_PER_YEAR: f64 = 365.2425;

pub fn days_in_gregorian_month(year: i32, month: u32) -> u32 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if (year % 4 == 0 && year % 100 != 0) || year % 400 == 0 {
                29
            } else {
                28
            }
        }
        _ => 30,
    }
}

/// Aryabhatt Gregorian-Calendar 360-day decimal year anchor at birth date (midnight, 1-indexed day).
pub fn birth_to_cal360_yr(b: &BirthData) -> f64 {
    b.year as f64 + (b.month as f64 - 1.0) / 12.0 + (b.day as f64) / 360.0
}

/// Convert local Julian Day back to approximate cal360 decimal year for prediction timeline lookup.
pub fn local_jd_to_cal360_yr(jd_ut: f64, tz_offset: f64) -> f64 {
    let local_jd = jd_ut + tz_offset / 24.0;
    let (y, m, d, h) = swisseph::date::revjul(local_jd, CalendarType::Gregorian);
    let dim = days_in_gregorian_month(y, m as u32) as f64;
    y as f64 + (m as f64 - 1.0) / 12.0 + (d as f64 + h / 24.0) / (12.0 * dim)
}

/// Exact Aryabhatt cal360 decimal year -> local (year, month, day, hour, minute, second).
pub fn cal360_yr_to_local_dt(yr_val: f64) -> (i32, u32, u32, u32, u32, u32) {
    let mut year = yr_val.floor() as i32;
    let rem_m = (yr_val - year as f64) * 12.0;
    let m_idx = (rem_m.floor() as i32).clamp(0, 11);
    let mut m = (m_idx + 1) as u32;
    let frac_m = rem_m - m_idx as f64;
    let dim = days_in_gregorian_month(year, m);
    let day_float = frac_m * (dim as f64);
    let mut d_int = day_float.floor() as i32;
    let rem_d = day_float - day_float.floor();
    if d_int < 1 {
        if m == 1 {
            year -= 1;
            m = 12;
        } else {
            m -= 1;
        }
        d_int = days_in_gregorian_month(year, m) as i32;
    }
    let mut tot_secs = (rem_d * 86400.0).round() as i64;
    if tot_secs >= 86400 {
        tot_secs -= 86400;
        d_int += 1;
        let cur_dim = days_in_gregorian_month(year, m) as i32;
        if d_int > cur_dim {
            d_int = 1;
            if m == 12 {
                year += 1;
                m = 1;
            } else {
                m += 1;
            }
        }
    }
    let hh = (tot_secs / 3600) as u32;
    let mm = ((tot_secs % 3600) / 60) as u32;
    let ss = (tot_secs % 60) as u32;
    (year, m, d_int as u32, hh, mm, ss)
}

fn fmt_cal_dt_date(dt: (i32, u32, u32, u32, u32, u32)) -> String {
    format!("{:04}-{:02}-{:02}", dt.0, dt.1, dt.2)
}

fn fmt_cal_dt_hm(dt: (i32, u32, u32, u32, u32, u32)) -> String {
    format!("{:04}-{:02}-{:02} {:02}:{:02}", dt.0, dt.1, dt.2, dt.3, dt.4)
}

pub fn cal360_yr_to_jd_ut(yr_val: f64, tz_offset: f64) -> f64 {
    let (y, m, d, hh, mm, ss) = cal360_yr_to_local_dt(yr_val);
    let local_h = hh as f64 + mm as f64 / 60.0 + ss as f64 / 3600.0;
    swisseph::date::julday(y, m as i32, d as i32, local_h, CalendarType::Gregorian) - tz_offset / 24.0
}

pub fn format_balance_hms(yrs: f64, days_per_month: f64) -> String {
    let clamped = yrs.max(0.0);
    let mut y = clamped.floor() as i64;
    let rem_m = (clamped - y as f64) * 12.0;
    let mut m = rem_m.floor() as i64;
    let rem_d = (rem_m - m as f64) * days_per_month;
    let mut d = rem_d.floor() as i64;
    let mut secs = ((rem_d - d as f64) * 86400.0).round() as i64;
    if secs >= 86400 {
        secs -= 86400;
        d += 1;
    }
    let dpm_int = days_per_month.round() as i64;
    if d >= dpm_int {
        d -= dpm_int;
        m += 1;
    }
    if m >= 12 {
        m -= 12;
        y += 1;
    }
    let hh = secs / 3600;
    let mm = (secs % 3600) / 60;
    let ss = secs % 60;
    format!("{y}y {m}m {d}d {hh:02}:{mm:02}:{ss:02}")
}

pub const VIM_LORDS: [(&str, f64); 9] = [
    ("Ketu", 7.0),
    ("Venus", 20.0),
    ("Sun", 6.0),
    ("Moon", 10.0),
    ("Mars", 7.0),
    ("Rahu", 18.0),
    ("Jupiter", 16.0),
    ("Saturn", 19.0),
    ("Mercury", 17.0),
];

pub const TRIBHAGI_LORDS: [(&str, f64); 9] = [
    ("Ketu", 7.0 / 3.0),
    ("Venus", 20.0 / 3.0),
    ("Sun", 6.0 / 3.0),
    ("Moon", 10.0 / 3.0),
    ("Mars", 7.0 / 3.0),
    ("Rahu", 18.0 / 3.0),
    ("Jupiter", 16.0 / 3.0),
    ("Saturn", 19.0 / 3.0),
    ("Mercury", 17.0 / 3.0),
];

pub const YOGINI_LORDS: [(&str, f64); 8] = [
    ("Mangala (Moon)", 1.0),
    ("Pingala (Sun)", 2.0),
    ("Dhanya (Jupiter)", 3.0),
    ("Bhramari (Mars)", 4.0),
    ("Bhadrika (Mercury)", 5.0),
    ("Ulka (Saturn)", 6.0),
    ("Siddha (Venus)", 7.0),
    ("Sankata (Rahu)", 8.0),
];

pub const ASHT_LORDS: [(&str, f64); 8] = [
    ("Sun", 6.0),
    ("Moon", 15.0),
    ("Mars", 8.0),
    ("Mercury", 17.0),
    ("Saturn", 10.0),
    ("Jupiter", 19.0),
    ("Rahu", 12.0),
    ("Venus", 21.0),
];

use std::sync::atomic::{AtomicI64, Ordering};

static OVERRIDE_UNIX_SECS: AtomicI64 = AtomicI64::new(0);

pub fn set_current_unix_secs(secs: i64) {
    OVERRIDE_UNIX_SECS.store(secs, Ordering::Relaxed);
}

fn now_jd_ut() -> f64 {
    let ov = OVERRIDE_UNIX_SECS.load(Ordering::Relaxed);
    if ov > 0 {
        return 2440587.5 + (ov as f64) / 86400.0;
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        let now = Utc::now();
        let secs = now.timestamp() as f64 + now.timestamp_subsec_nanos() as f64 / 1e9;
        2440587.5 + secs / 86400.0
    }
    #[cfg(target_arch = "wasm32")]
    {
        2461000.5
    }
}

pub fn current_year() -> i32 {
    let (y, _, _, _) = swisseph::date::revjul(now_jd_ut(), CalendarType::Gregorian);
    y
}

fn fmt_jd_date(jd_ut: f64, tz_offset: f64) -> String {
    let dt = jd_to_local_datetime(jd_ut, tz_offset);
    dt[..10].to_string()
}

fn fmt_jd_hm(jd_ut: f64, tz_offset: f64) -> String {
    let dt = jd_to_local_datetime(jd_ut, tz_offset);
    dt[..16].to_string()
}

fn system_lords_and_total(system_name: &str) -> (&'static [(&'static str, f64)], f64) {
    if system_name.contains("Yogini") {
        (&YOGINI_LORDS, 36.0)
    } else if system_name.contains("Ashtottari") {
        (&ASHT_LORDS, 108.0)
    } else if system_name.contains("Tribhagi") {
        (&TRIBHAGI_LORDS, 40.0)
    } else {
        (&VIM_LORDS, 120.0)
    }
}

/// Build Levels 1-3 (Mahadasha -> Antardasha -> Pratyantardasha) using exact fractional Julian Days,
/// automatically looping cycles until at least `min_span_years` (100+ years) from birth are covered.
fn build_nakshatra_dasha_jd(
    birth_jd: f64,
    now_jd: f64,
    tz_offset: f64,
    lords: &[(&str, f64)],
    start_idx: usize,
    balance_fraction: f64,
    total_years: f64,
    min_span_years: f64,
    days_per_year: f64,
) -> Vec<DashaPeriod> {
    let n = lords.len();
    let dpy = if days_per_year > 0.0 { days_per_year } else { DAYS_PER_YEAR };
    let target_end_jd = birth_jd + min_span_years * dpy;
    let mut cursor = birth_jd;
    let mut mahas = Vec::new();
    let mut step = 0usize;

    while cursor < target_end_jd && step < 40 {
        let idx = (start_idx + step) % n;
        let (lord, full_yrs) = lords[idx];
        let md_yrs = if step == 0 {
            full_yrs * balance_fraction
        } else {
            full_yrs
        };
        let md_start = cursor;
        let md_end = md_start + md_yrs * dpy;
        let md_current = now_jd >= md_start && now_jd < md_end;

        let theoretical_md_start = if step == 0 {
            md_end - full_yrs * dpy
        } else {
            md_start
        };
        let mut ad_cursor = theoretical_md_start;
        let mut ads = Vec::new();

        for ad_step in 0..n {
            let ad_idx = (idx + ad_step) % n;
            let (ad_lord, ad_base) = lords[ad_idx];
            let ad_yrs = full_yrs * ad_base / total_years;
            let ad_start = ad_cursor;
            let ad_end = ad_start + ad_yrs * dpy;
            ad_cursor = ad_end;

            if ad_end <= birth_jd {
                continue;
            }
            let eff_ad_start = ad_start.max(birth_jd);
            let ad_current = now_jd >= eff_ad_start && now_jd < ad_end;

            let mut pd_cursor = ad_start;
            let mut pds = Vec::new();
            for pd_step in 0..n {
                let pd_idx = (ad_idx + pd_step) % n;
                let (pd_lord, pd_base) = lords[pd_idx];
                let pd_yrs = ad_yrs * pd_base / total_years;
                let pd_start = pd_cursor;
                let pd_end = pd_start + pd_yrs * dpy;
                pd_cursor = pd_end;

                if pd_end <= birth_jd {
                    continue;
                }
                let eff_pd_start = pd_start.max(birth_jd);
                let eff_pd_yrs = (pd_end - eff_pd_start) / dpy;
            pds.push(DashaPeriod {
                    lord: pd_lord.to_string(),
                    start_date: fmt_jd_date(eff_pd_start, tz_offset),
                    end_date: fmt_jd_date(pd_end, tz_offset),
                    start_datetime: fmt_jd_hm(eff_pd_start, tz_offset),
                    end_datetime: fmt_jd_hm(pd_end, tz_offset),
                    start_jd: eff_pd_start,
                    end_jd: pd_end,
                    duration_years: (eff_pd_yrs * 1_000_000.0).round() / 1_000_000.0,
                    raw_start_yr: None,
                    raw_end_yr: None,
                    balance_hms: None,
                    is_current: now_jd >= eff_pd_start && now_jd < pd_end,
                    sub_periods: Vec::new(),
                });
            }

            let eff_ad_yrs = (ad_end - eff_ad_start) / dpy;
            ads.push(DashaPeriod {
                lord: ad_lord.to_string(),
                start_date: fmt_jd_date(eff_ad_start, tz_offset),
                end_date: fmt_jd_date(ad_end, tz_offset),
                start_datetime: fmt_jd_hm(eff_ad_start, tz_offset),
                end_datetime: fmt_jd_hm(ad_end, tz_offset),
                start_jd: eff_ad_start,
                end_jd: ad_end,
                duration_years: (eff_ad_yrs * 1_000_000.0).round() / 1_000_000.0,
                raw_start_yr: None,
                raw_end_yr: None,
                balance_hms: None,
                is_current: ad_current,
                sub_periods: pds,
            });
        }

        mahas.push(DashaPeriod {
            lord: lord.to_string(),
            start_date: fmt_jd_date(md_start, tz_offset),
            end_date: fmt_jd_date(md_end, tz_offset),
            start_datetime: fmt_jd_hm(md_start, tz_offset),
            end_datetime: fmt_jd_hm(md_end, tz_offset),
            start_jd: md_start,
            end_jd: md_end,
            duration_years: (md_yrs * 1_000_000.0).round() / 1_000_000.0,
            raw_start_yr: None,
            raw_end_yr: None,
            balance_hms: if step == 0 {
                Some(format_balance_hms(md_yrs, dpy / 12.0))
            } else {
                None
            },
            is_current: md_current,
            sub_periods: ads,
        });
        cursor = md_end;
        step += 1;
    }
    mahas
}

/// Build Levels 1-3 using Aryabhatt's Gregorian-Calendar `cal360` decimal-year arithmetic
/// (1 year = 12 calendar months = 360 conceptual days, scaled to each month's actual days).
fn build_nakshatra_dasha_cal360(
    birth: &BirthData,
    birth_jd: f64,
    now_jd: f64,
    lords: &[(&str, f64)],
    start_idx: usize,
    balance_fraction: f64,
    total_years: f64,
    min_span_years: f64,
) -> Vec<DashaPeriod> {
    let n = lords.len();
    let tz_offset = birth.tz_offset;
    let base_yr = birth_to_cal360_yr(birth);
    let target_end_yr = base_yr + min_span_years;
    let birth_date_str = format!("{:04}-{:02}-{:02}", birth.year, birth.month, birth.day);
    let birth_hm_str = format!(
        "{:04}-{:02}-{:02} {:02}:{:02}",
        birth.year, birth.month, birth.day, birth.hour, birth.minute
    );

    let mut cursor_yr = base_yr;
    let mut prev_md_end_jd = birth_jd;
    let mut mahas = Vec::new();
    let mut step = 0usize;

    while cursor_yr < target_end_yr && step < 40 {
        let idx = (start_idx + step) % n;
        let (lord, full_yrs) = lords[idx];
        let md_yrs = if step == 0 {
            full_yrs * balance_fraction
        } else {
            full_yrs
        };
        let md_start_yr = cursor_yr;
        let md_end_yr = md_start_yr + md_yrs;
        let md_end_dt = cal360_yr_to_local_dt(md_end_yr);
        let md_end_jd = cal360_yr_to_jd_ut(md_end_yr, tz_offset);

        let (md_start_date, md_start_hm, md_start_jd) = if step == 0 {
            (birth_date_str.clone(), birth_hm_str.clone(), birth_jd)
        } else {
            let dt = cal360_yr_to_local_dt(md_start_yr);
            (fmt_cal_dt_date(dt), fmt_cal_dt_hm(dt), prev_md_end_jd)
        };
        let md_current = now_jd >= md_start_jd && now_jd < md_end_jd;

        let theoretical_md_start_yr = if step == 0 {
            md_end_yr - full_yrs
        } else {
            md_start_yr
        };
        let mut ad_cursor_yr = theoretical_md_start_yr;
        let mut prev_ad_end_jd = md_start_jd;
        let mut ads = Vec::new();

        for ad_step in 0..n {
            let ad_idx = (idx + ad_step) % n;
            let (ad_lord, ad_base) = lords[ad_idx];
            let ad_yrs = full_yrs * ad_base / total_years;
            let ad_start_yr = ad_cursor_yr;
            let ad_end_yr = ad_start_yr + ad_yrs;
            ad_cursor_yr = ad_end_yr;

            if ad_end_yr <= base_yr + 1e-9 {
                continue;
            }

            let ad_clipped = ad_start_yr < base_yr - 1e-9;
            let eff_ad_start_yr = if ad_clipped { base_yr } else { ad_start_yr };
            let eff_ad_yrs = ad_end_yr - eff_ad_start_yr;
            let ad_end_dt = cal360_yr_to_local_dt(ad_end_yr);
            let ad_end_jd = if ad_step == n - 1 {
                md_end_jd
            } else {
                cal360_yr_to_jd_ut(ad_end_yr, tz_offset)
            };

            let (ad_start_date, ad_start_hm, eff_ad_start_jd) = if ad_clipped {
                (birth_date_str.clone(), birth_hm_str.clone(), birth_jd)
            } else {
                let dt = cal360_yr_to_local_dt(ad_start_yr);
                let s_jd = if ads.is_empty() {
                    md_start_jd
                } else {
                    prev_ad_end_jd
                };
                (fmt_cal_dt_date(dt), fmt_cal_dt_hm(dt), s_jd)
            };
            prev_ad_end_jd = ad_end_jd;

            let mut pd_cursor_yr = ad_start_yr;
            let mut prev_pd_end_jd = eff_ad_start_jd;
            let mut pds = Vec::new();
            for pd_step in 0..n {
                let pd_idx = (ad_idx + pd_step) % n;
                let (pd_lord, pd_base) = lords[pd_idx];
                let pd_yrs = ad_yrs * pd_base / total_years;
                let pd_start_yr = pd_cursor_yr;
                let pd_end_yr = pd_start_yr + pd_yrs;
                pd_cursor_yr = pd_end_yr;

                if pd_end_yr <= base_yr + 1e-9 {
                    continue;
                }

                let pd_clipped = pd_start_yr < base_yr - 1e-9;
                let eff_pd_start_yr = if pd_clipped { base_yr } else { pd_start_yr };
                let eff_pd_yrs = pd_end_yr - eff_pd_start_yr;
                let pd_end_dt = cal360_yr_to_local_dt(pd_end_yr);
                let pd_end_jd = if pd_step == n - 1 {
                    ad_end_jd
                } else {
                    cal360_yr_to_jd_ut(pd_end_yr, tz_offset)
                };

                let (pd_start_date, pd_start_hm, eff_pd_start_jd) = if pd_clipped {
                    (birth_date_str.clone(), birth_hm_str.clone(), birth_jd)
                } else {
                    let dt = cal360_yr_to_local_dt(pd_start_yr);
                    let s_jd = if pds.is_empty() {
                        eff_ad_start_jd
                    } else {
                        prev_pd_end_jd
                    };
                    (fmt_cal_dt_date(dt), fmt_cal_dt_hm(dt), s_jd)
                };
                prev_pd_end_jd = pd_end_jd;

                pds.push(DashaPeriod {
                    lord: pd_lord.to_string(),
                    start_date: pd_start_date,
                    end_date: fmt_cal_dt_date(pd_end_dt),
                    start_datetime: pd_start_hm,
                    end_datetime: fmt_cal_dt_hm(pd_end_dt),
                    start_jd: eff_pd_start_jd,
                    end_jd: pd_end_jd,
                    duration_years: (eff_pd_yrs * 1_000_000.0).round() / 1_000_000.0,
                    raw_start_yr: Some(pd_start_yr),
                    raw_end_yr: Some(pd_end_yr),
                    balance_hms: None,
                    is_current: now_jd >= eff_pd_start_jd && now_jd < pd_end_jd,
                    sub_periods: Vec::new(),
                });
            }

            ads.push(DashaPeriod {
                lord: ad_lord.to_string(),
                start_date: ad_start_date,
                end_date: fmt_cal_dt_date(ad_end_dt),
                start_datetime: ad_start_hm,
                end_datetime: fmt_cal_dt_hm(ad_end_dt),
                start_jd: eff_ad_start_jd,
                end_jd: ad_end_jd,
                duration_years: (eff_ad_yrs * 1_000_000.0).round() / 1_000_000.0,
                raw_start_yr: Some(ad_start_yr),
                raw_end_yr: Some(ad_end_yr),
                balance_hms: None,
                is_current: now_jd >= eff_ad_start_jd && now_jd < ad_end_jd,
                sub_periods: pds,
            });
        }

        mahas.push(DashaPeriod {
            lord: lord.to_string(),
            start_date: md_start_date,
            end_date: fmt_cal_dt_date(md_end_dt),
            start_datetime: md_start_hm,
            end_datetime: fmt_cal_dt_hm(md_end_dt),
            start_jd: md_start_jd,
            end_jd: md_end_jd,
            duration_years: (md_yrs * 1_000_000.0).round() / 1_000_000.0,
            raw_start_yr: Some(theoretical_md_start_yr),
            raw_end_yr: Some(md_end_yr),
            balance_hms: if step == 0 {
                Some(format_balance_hms(md_yrs, 30.0))
            } else {
                None
            },
            is_current: md_current,
            sub_periods: ads,
        });
        cursor_yr = md_end_yr;
        prev_md_end_jd = md_end_jd;
        step += 1;
    }
    mahas
}

/// Compute Level 4 (Sookshma Dasha) and Level 5 (Prana Dasha) for any Pratyantardasha
pub fn compute_sookshma_and_prana_periods(
    system_name: &str,
    pd_lord: &str,
    pd_start_jd: f64,
    pd_end_jd: f64,
    tz_offset: f64,
    now_jd: f64,
) -> Vec<DashaPeriod> {
    let (lords, total_years) = system_lords_and_total(system_name);
    let n = lords.len();
    let pd_idx = lords
        .iter()
        .position(|(l, _)| *l == pd_lord)
        .unwrap_or(0);
    let pd_days = (pd_end_jd - pd_start_jd).max(0.0);

    let mut s_cursor = pd_start_jd;
    let mut sookshmas = Vec::with_capacity(n);

    for s_step in 0..n {
        let s_idx = (pd_idx + s_step) % n;
        let (s_lord, s_base) = lords[s_idx];
        let s_days = pd_days * s_base / total_years;
        let s_start = s_cursor;
        let s_end = s_start + s_days;
        s_cursor = s_end;

        // Level 5: Prana Dasha inside each Sookshma
        let mut p_cursor = s_start;
        let mut pranas = Vec::with_capacity(n);
        for p_step in 0..n {
            let p_idx = (s_idx + p_step) % n;
            let (p_lord, p_base) = lords[p_idx];
            let p_days = s_days * p_base / total_years;
            let p_start = p_cursor;
            let p_end = p_start + p_days;
            p_cursor = p_end;

            pranas.push(DashaPeriod {
                lord: p_lord.to_string(),
                start_date: fmt_jd_date(p_start, tz_offset),
                end_date: fmt_jd_date(p_end, tz_offset),
                start_datetime: fmt_jd_hm(p_start, tz_offset),
                end_datetime: fmt_jd_hm(p_end, tz_offset),
                start_jd: p_start,
                end_jd: p_end,
                duration_years: p_days / DAYS_PER_YEAR,
                raw_start_yr: None,
                raw_end_yr: None,
                balance_hms: None,
                is_current: now_jd >= p_start && now_jd < p_end,
                sub_periods: Vec::new(),
            });
        }

        sookshmas.push(DashaPeriod {
            lord: s_lord.to_string(),
            start_date: fmt_jd_date(s_start, tz_offset),
            end_date: fmt_jd_date(s_end, tz_offset),
            start_datetime: fmt_jd_hm(s_start, tz_offset),
            end_datetime: fmt_jd_hm(s_end, tz_offset),
            start_jd: s_start,
            end_jd: s_end,
            duration_years: s_days / DAYS_PER_YEAR,
            raw_start_yr: None,
            raw_end_yr: None,
            balance_hms: None,
            is_current: now_jd >= s_start && now_jd < s_end,
            sub_periods: pranas,
        });
    }

    sookshmas
}

/// Compute Level 4 (Sookshma / Vidasha) and Level 5 (Prana) using Aryabhatt `cal360` decimal years.
#[allow(clippy::too_many_arguments)]
pub fn compute_sookshma_and_prana_cal360(
    system_name: &str,
    pd_lord: &str,
    pd_raw_start_yr: f64,
    pd_raw_end_yr: f64,
    pd_start_jd: f64,
    pd_end_jd: f64,
    birth_opt: Option<&BirthData>,
    tz_offset: f64,
    now_jd: f64,
) -> Vec<DashaPeriod> {
    let (lords, total_years) = system_lords_and_total(system_name);
    let n = lords.len();
    let pd_idx = lords
        .iter()
        .position(|(l, _)| *l == pd_lord)
        .unwrap_or(0);
    let pd_span_yr = (pd_raw_end_yr - pd_raw_start_yr).max(0.0);

    let birth_cal_yr = birth_opt.map(birth_to_cal360_yr);
    let birth_date_str = birth_opt.map(|b| format!("{:04}-{:02}-{:02}", b.year, b.month, b.day));
    let birth_hm_str = birth_opt.map(|b| {
        format!(
            "{:04}-{:02}-{:02} {:02}:{:02}",
            b.year, b.month, b.day, b.hour, b.minute
        )
    });

    let mut s_cursor_yr = pd_raw_start_yr;
    let mut prev_s_end_jd = pd_start_jd;
    let mut sookshmas = Vec::with_capacity(n);

    for s_step in 0..n {
        let s_idx = (pd_idx + s_step) % n;
        let (s_lord, s_base) = lords[s_idx];
        let s_yrs = pd_span_yr * s_base / total_years;
        let s_start_yr = s_cursor_yr;
        let s_end_yr = s_start_yr + s_yrs;
        s_cursor_yr = s_end_yr;

        if let Some(byr) = birth_cal_yr {
            if s_end_yr <= byr + 1e-9 {
                continue;
            }
        }

        let s_clipped = birth_cal_yr.is_some_and(|byr| s_start_yr < byr - 1e-9);
        let s_end_dt = cal360_yr_to_local_dt(s_end_yr);
        let eff_s_end_jd = if s_step == n - 1 {
            pd_end_jd
        } else {
            cal360_yr_to_jd_ut(s_end_yr, tz_offset)
        };
        let (s_start_date, s_start_hm, eff_s_start_jd) = if s_clipped {
            (
                birth_date_str.clone().unwrap_or_default(),
                birth_hm_str.clone().unwrap_or_default(),
                pd_start_jd,
            )
        } else {
            let dt = cal360_yr_to_local_dt(s_start_yr);
            let s_jd = if sookshmas.is_empty() {
                pd_start_jd
            } else {
                prev_s_end_jd
            };
            (fmt_cal_dt_date(dt), fmt_cal_dt_hm(dt), s_jd)
        };
        prev_s_end_jd = eff_s_end_jd;

        let mut p_cursor_yr = s_start_yr;
        let mut prev_p_end_jd = eff_s_start_jd;
        let mut pranas = Vec::with_capacity(n);
        for p_step in 0..n {
            let p_idx = (s_idx + p_step) % n;
            let (p_lord, p_base) = lords[p_idx];
            let p_yrs = s_yrs * p_base / total_years;
            let p_start_yr = p_cursor_yr;
            let p_end_yr = p_start_yr + p_yrs;
            p_cursor_yr = p_end_yr;

            if let Some(byr) = birth_cal_yr {
                if p_end_yr <= byr + 1e-9 {
                    continue;
                }
            }

            let p_clipped = birth_cal_yr.is_some_and(|byr| p_start_yr < byr - 1e-9);
            let p_end_dt = cal360_yr_to_local_dt(p_end_yr);
            let eff_p_end_jd = if p_step == n - 1 {
                eff_s_end_jd
            } else {
                cal360_yr_to_jd_ut(p_end_yr, tz_offset)
            };
            let (p_start_date, p_start_hm, eff_p_start_jd) = if p_clipped {
                (
                    birth_date_str.clone().unwrap_or_default(),
                    birth_hm_str.clone().unwrap_or_default(),
                    eff_s_start_jd,
                )
            } else {
                let dt = cal360_yr_to_local_dt(p_start_yr);
                let p_jd = if pranas.is_empty() {
                    eff_s_start_jd
                } else {
                    prev_p_end_jd
                };
                (fmt_cal_dt_date(dt), fmt_cal_dt_hm(dt), p_jd)
            };
            prev_p_end_jd = eff_p_end_jd;

            let eff_p_yrs = if p_clipped {
                p_end_yr - birth_cal_yr.unwrap_or(p_start_yr)
            } else {
                p_yrs
            };
            pranas.push(DashaPeriod {
                lord: p_lord.to_string(),
                start_date: p_start_date,
                end_date: fmt_cal_dt_date(p_end_dt),
                start_datetime: p_start_hm,
                end_datetime: fmt_cal_dt_hm(p_end_dt),
                start_jd: eff_p_start_jd,
                end_jd: eff_p_end_jd,
                duration_years: eff_p_yrs,
                raw_start_yr: Some(p_start_yr),
                raw_end_yr: Some(p_end_yr),
                balance_hms: None,
                is_current: now_jd >= eff_p_start_jd && now_jd < eff_p_end_jd,
                sub_periods: Vec::new(),
            });
        }

        let eff_s_yrs = if s_clipped {
            s_end_yr - birth_cal_yr.unwrap_or(s_start_yr)
        } else {
            s_yrs
        };
        sookshmas.push(DashaPeriod {
            lord: s_lord.to_string(),
            start_date: s_start_date,
            end_date: fmt_cal_dt_date(s_end_dt),
            start_datetime: s_start_hm,
            end_datetime: fmt_cal_dt_hm(s_end_dt),
            start_jd: eff_s_start_jd,
            end_jd: eff_s_end_jd,
            duration_years: eff_s_yrs,
            raw_start_yr: Some(s_start_yr),
            raw_end_yr: Some(s_end_yr),
            balance_hms: None,
            is_current: now_jd >= eff_s_start_jd && now_jd < eff_s_end_jd,
            sub_periods: pranas,
        });
    }

    sookshmas
}

fn clean_planet_name(lord: &str) -> &str {
    if let Some(start) = lord.find('(') {
        if let Some(end) = lord.find(')') {
            return &lord[start + 1..end];
        }
    }
    lord
}

pub fn interpret_dasha_combo(
    md: &str,
    ad: &str,
    pd: &str,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
) -> String {
    let find_p = |name: &str| planets.iter().find(|p| p.name == clean_planet_name(name));
    let owned_houses = |name: &str| -> Vec<usize> {
        let Some(p_idx) = PLANET_NAMES.iter().position(|&n| n == clean_planet_name(name)) else {
            return Vec::new();
        };
        if p_idx >= 7 {
            return Vec::new();
        }
        (0..12)
            .filter(|&h| RASHI_LORD_IDX[(lagna.rashi + h) % 12] == p_idx)
            .map(|h| h + 1)
            .collect()
    };

    let md_p = find_p(md);
    let ad_p = find_p(ad);
    let pd_p = find_p(pd);

    let mut parts = Vec::new();
    if let Some(mp) = md_p {
        let owns = owned_houses(md);
        let own_str = if owns.is_empty() {
            "karmic node".to_string()
        } else {
            format!("lord of H{}", owns.iter().map(|h| h.to_string()).collect::<Vec<_>>().join("/H"))
        };
        let sb_note = shadbala
            .iter()
            .find(|s| s.planet == mp.name)
            .map(|s| format!(", Shadbala {} ({:.2}x)", s.strength_label, s.ratio))
            .unwrap_or_default();
        parts.push(format!(
            "{} Mahadasha ({}, placed in H{} in {}{sb_note}) sets the overarching life chapter.",
            mp.name, own_str, mp.house, mp.dignity
        ));
    }

    if let (Some(mp), Some(ap)) = (md_p, ad_p) {
        let dist = ((ap.rashi + 12 - mp.rashi) % 12) + 1;
        let rel = match dist {
            1 => "conjunct MD lord (intense unified activation)",
            5 | 9 => "in 5/9 Navapanchama from MD lord (harmonious fortune & flow)",
            4 | 7 | 10 => "in Kendra from MD lord (active results & tangible progress)",
            3 | 11 => "in 3/11 Upachaya from MD lord (effort yields growing gains)",
            6 | 8 => "in 6/8 Shadashtaka from MD lord (friction, pivots & disciplined effort needed)",
            _ => "in 2/12 Dwirdwadasha from MD lord (resource shifts, expenses or restructuring)",
        };
        parts.push(format!(
            "{} Antardasha (H{}, {}) is {rel}.",
            ap.name, ap.house, ap.dignity
        ));
    }

    if let Some(pp) = pd_p {
        parts.push(format!(
            "{} Pratyantardasha focuses short-term events on House {} themes.",
            pp.name, pp.house
        ));
    }

    if parts.is_empty() {
        format!("Active cycle: {md} / {ad} / {pd}.")
    } else {
        parts.join(" ")
    }
}

pub fn compute_active_5_level_chain(
    birth: &BirthData,
    vim_mahas: &[DashaPeriod],
    tz_offset: f64,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
    shadbala: &[ShadbalaEntry],
) -> ActiveDashaChain {
    let now_jd = now_jd_ut();
    let md = vim_mahas
        .iter()
        .find(|m| m.is_current)
        .or_else(|| vim_mahas.first());
    let ad = md.and_then(|m| m.sub_periods.iter().find(|a| a.is_current).or_else(|| m.sub_periods.first()));
    let pd = ad.and_then(|a| a.sub_periods.iter().find(|p| p.is_current).or_else(|| a.sub_periods.first()));

    let md_lord = md.map(|m| m.lord.clone()).unwrap_or_else(|| "—".into());
    let ad_lord = ad.map(|a| a.lord.clone()).unwrap_or_else(|| "—".into());
    let pd_lord = pd.map(|p| p.lord.clone()).unwrap_or_else(|| "—".into());

    let (sookshma_lord, prana_lord, prana_window) = if let Some(p) = pd {
        let sookshmas = if let (Some(rs), Some(re)) = (p.raw_start_yr, p.raw_end_yr) {
            compute_sookshma_and_prana_cal360(
                "Vimshottari Dasha",
                &p.lord,
                rs,
                re,
                p.start_jd,
                p.end_jd,
                Some(birth),
                tz_offset,
                now_jd,
            )
        } else {
            compute_sookshma_and_prana_periods(
                "Vimshottari Dasha",
                &p.lord,
                p.start_jd,
                p.end_jd,
                tz_offset,
                now_jd,
            )
        };
        let cur_s = sookshmas.iter().find(|s| s.is_current).or_else(|| sookshmas.first());
        let cur_pr = cur_s.and_then(|s| s.sub_periods.iter().find(|pr| pr.is_current).or_else(|| s.sub_periods.first()));
        (
            cur_s.map(|s| s.lord.clone()).unwrap_or_else(|| "—".into()),
            cur_pr.map(|pr| pr.lord.clone()).unwrap_or_else(|| "—".into()),
            cur_pr
                .map(|pr| format!("{} → {}", pr.start_datetime, pr.end_datetime))
                .unwrap_or_default(),
        )
    } else {
        ("—".into(), "—".into(), String::new())
    };

    let reading = interpret_dasha_combo(&md_lord, &ad_lord, &pd_lord, lagna, planets, shadbala);

    ActiveDashaChain {
        system_name: "Vimshottari Dasha".to_string(),
        mahadasha: md_lord,
        antardasha: ad_lord,
        pratyantardasha: pd_lord,
        sookshma: sookshma_lord,
        prana: prana_lord,
        prana_window,
        reading,
    }
}

pub fn compute_dasha_sublevels(req: &DashaSublevelRequest) -> Result<DashaSublevelResponse, String> {
    let now_jd = now_jd_ut();
    let sookshmas = if let (Some(rs), Some(re)) = (req.pd_raw_start_yr, req.pd_raw_end_yr) {
        compute_sookshma_and_prana_cal360(
            &req.system_name,
            &req.pd_lord,
            rs,
            re,
            req.pd_start_jd,
            req.pd_end_jd,
            req.birth_data.as_ref(),
            req.tz_offset,
            now_jd,
        )
    } else {
        compute_sookshma_and_prana_periods(
            &req.system_name,
            &req.pd_lord,
            req.pd_start_jd,
            req.pd_end_jd,
            req.tz_offset,
            now_jd,
        )
    };

    let reading = if let (Some(b), Some(md), Some(ad)) = (&req.birth_data, &req.md_lord, &req.ad_lord) {
        let jd = birth_to_jd_ut(b);
        let eph = crate::ephemeris::make_ephemeris_for_jd(&b.ayanamsha, jd)?;
        let (lagna, mut planets, _) =
            crate::ephemeris::compute_positions(&eph, jd, b.latitude, b.longitude, &b.node_type)?;
        crate::ephemeris::apply_node_dignity(&mut planets, &b.node_dignity_mode);
        let (sr, ss) = crate::ephemeris::compute_sunrise_sunset_mode(
            &eph,
            jd,
            b.tz_offset,
            b.latitude,
            b.longitude,
            b.altitude,
            &b.sunrise_mode,
        );
        let ay_offset = if crate::ephemeris::is_lahiri_ayanamsha(&b.ayanamsha) {
            crate::ephemeris::aryabhatt_lahiri_ayanamsha_offset_deg(jd)
        } else {
            0.0
        };
        let mc_sid = eph
            .houses_ex2(
                jd,
                swisseph::CalcFlags::SIDEREAL,
                b.latitude,
                b.longitude,
                swisseph::HouseSystem::WholeSign,
            )
            .ok()
            .map(|h| crate::constants::normalize_deg(h.ascmc.mc - ay_offset));
        let sb = crate::strengths::compute_shadbala_with_mc(&lagna, &planets, jd, sr, ss, mc_sid);
        interpret_dasha_combo(md, ad, &req.pd_lord, &lagna, &planets, &sb)
    } else {
        format!("Sub-periods for {} Pratyantardasha.", req.pd_lord)
    };

    Ok(DashaSublevelResponse { sookshmas, reading })
}

fn build_rashi_dasha(
    birth_jd: f64,
    now_jd: f64,
    tz_offset: f64,
    order_and_years: &[(usize, f64)],
    direct_sub: bool,
) -> Vec<DashaPeriod> {
    let target_end_jd = birth_jd + 105.0 * DAYS_PER_YEAR;
    let mut cursor = birth_jd;
    let mut mahas = Vec::new();
    let mut step = 0usize;

    while cursor < target_end_jd && step < 36 {
        let (rashi, yrs) = order_and_years[step % order_and_years.len()];
        let md_start = cursor;
        let md_end = md_start + yrs * DAYS_PER_YEAR;
        let md_current = now_jd >= md_start && now_jd < md_end;

        let ad_yrs = yrs / 12.0;
        let mut ad_cursor = md_start;
        let mut ads = Vec::with_capacity(12);
        for sub_step in 0..12 {
            let sub_rashi = if direct_sub {
                (rashi + sub_step) % 12
            } else {
                (rashi + 12 - sub_step) % 12
            };
            let ad_start = ad_cursor;
            let ad_end = ad_start + ad_yrs * DAYS_PER_YEAR;
            ad_cursor = ad_end;
            ads.push(DashaPeriod {
                lord: RASHI_NAMES[sub_rashi].to_string(),
                start_date: fmt_jd_date(ad_start, tz_offset),
                end_date: fmt_jd_date(ad_end, tz_offset),
                start_datetime: fmt_jd_hm(ad_start, tz_offset),
                end_datetime: fmt_jd_hm(ad_end, tz_offset),
                start_jd: ad_start,
                end_jd: ad_end,
                duration_years: (ad_yrs * 100.0).round() / 100.0,
                raw_start_yr: None,
                raw_end_yr: None,
                balance_hms: None,
                is_current: now_jd >= ad_start && now_jd < ad_end,
                sub_periods: Vec::new(),
            });
        }

        mahas.push(DashaPeriod {
            lord: RASHI_NAMES[rashi].to_string(),
            start_date: fmt_jd_date(md_start, tz_offset),
            end_date: fmt_jd_date(md_end, tz_offset),
            start_datetime: fmt_jd_hm(md_start, tz_offset),
            end_datetime: fmt_jd_hm(md_end, tz_offset),
            start_jd: md_start,
            end_jd: md_end,
            duration_years: yrs,
            raw_start_yr: None,
            raw_end_yr: None,
            balance_hms: None,
            is_current: md_current,
            sub_periods: ads,
        });
        cursor = md_end;
        step += 1;
    }
    mahas
}

pub fn compute_all_dashas(
    birth: &BirthData,
    lagna: &PlanetPosition,
    planets: &[PlanetPosition],
) -> Vec<DashaSystemResult> {
    let birth_jd = birth_to_jd_ut(birth);
    let now_jd = now_jd_ut();
    let mode = birth.effective_dasha_year_mode();
    let dpy = if mode == "Savana360" {
        360.0
    } else if mode == "Solar365" {
        DAYS_PER_YEAR
    } else if birth.dasha_year_days > 0.0 {
        birth.dasha_year_days
    } else {
        DAYS_PER_YEAR
    };

    let moon_lon = planets[1].longitude;
    let nak_span = 360.0 / 27.0;
    let nak_idx = (moon_lon / nak_span).floor() as usize % 27;
    let balance = 1.0 - ((moon_lon % nak_span) / nak_span);

    let build_nak = |lords: &[(&str, f64)], start_idx: usize, bal: f64, total_yrs: f64| {
        if mode == "Calendar360" {
            build_nakshatra_dasha_cal360(birth, birth_jd, now_jd, lords, start_idx, bal, total_yrs, 105.0)
        } else {
            build_nakshatra_dasha_jd(
                birth_jd,
                now_jd,
                birth.tz_offset,
                lords,
                start_idx,
                bal,
                total_yrs,
                105.0,
                dpy,
            )
        }
    };

    // 1. Vimshottari Dasha (120 years)
    let vimshottari = DashaSystemResult {
        system_name: "Vimshottari Dasha".to_string(),
        description: "120-year Moon Nakshatra cycle (Parashara universal 5-level dasha)".to_string(),
        total_years: 120.0,
        mahadashas: build_nak(&VIM_LORDS, nak_idx % 9, balance, 120.0),
    };

    // 2. Yogini Dasha (36 years x 3 cycles = 100+ years)
    let yogini_start = (nak_idx + 3) % 8;
    let yogini = DashaSystemResult {
        system_name: "Yogini Dasha".to_string(),
        description: "36-year rapid timing cycle repeated for 100+ years (5-level)".to_string(),
        total_years: 108.0,
        mahadashas: build_nak(&YOGINI_LORDS, yogini_start, balance, 36.0),
    };

    // 3. Ashtottari Dasha (108 years, classical 27-nakshatra mapping starting from Ardra)
    // Group sizes from Ardra (idx 5): Sun(4), Moon(3), Mars(4), Mercury(3), Saturn(3), Jupiter(3), Rahu(4), Venus(3) = 27
    let from_ardra = (nak_idx + 27 - 5) % 27;
    let asht_groups: [usize; 8] = [4, 3, 4, 3, 3, 3, 4, 3];
    let mut asht_start = 0usize;
    let mut offset_in_grp = from_ardra;
    for (g_idx, &g_len) in asht_groups.iter().enumerate() {
        if offset_in_grp < g_len {
            asht_start = g_idx;
            break;
        }
        offset_in_grp -= g_len;
    }
    let grp_len = asht_groups[asht_start] as f64;
    let asht_balance = ((grp_len - offset_in_grp as f64 - 1.0) + balance) / grp_len;
    let ashtottari = DashaSystemResult {
        system_name: "Ashtottari Dasha".to_string(),
        description: "108-year conditional dasha covering 100+ years (5-level)".to_string(),
        total_years: 108.0,
        mahadashas: build_nak(&ASHT_LORDS, asht_start, asht_balance, 108.0),
    };

    // 4. Chara Dasha (Jaimini K.N. Rao method with Scorpio/Aquarius dual-lordship & Exaltation/Debilitation ±1y)
    let ninth_from_lagna = (lagna.rashi + 8) % 12;
    let chara_direct = matches!(ninth_from_lagna, 0 | 1 | 2 | 6 | 7 | 8);
    let mut chara_seq = Vec::with_capacity(12);
    for step in 0..12 {
        let r = if chara_direct {
            (lagna.rashi + step) % 12
        } else {
            (lagna.rashi + 12 - step) % 12
        };
        let lord_idx = crate::ephemeris::jaimini_stronger_lord(r, planets);
        let lord_p = &planets[lord_idx];
        let lord_rashi = lord_p.rashi;
        let is_direct_sign = matches!(r, 0 | 1 | 2 | 6 | 7 | 8);
        let dist = if is_direct_sign {
            (lord_rashi + 12 - r) % 12
        } else {
            (r + 12 - lord_rashi) % 12
        };
        let mut yrs = if dist == 0 { 12i32 } else { dist as i32 };
        if lord_p.dignity == "Exalted" {
            yrs += 1;
        } else if lord_p.dignity == "Debilitated" {
            yrs -= 1;
        }
        chara_seq.push((r, yrs.clamp(1, 12) as f64));
    }
    let chara_total: f64 = chara_seq.iter().map(|(_, y)| *y).sum();
    let chara = DashaSystemResult {
        system_name: "Chara Dasha (Jaimini)".to_string(),
        description: "Rashi-based Jaimini dasha using K.N. Rao progression".to_string(),
        total_years: chara_total,
        mahadashas: build_rashi_dasha(birth_jd, now_jd, birth.tz_offset, &chara_seq, chara_direct),
    };

    // 5. Narayana Dasha
    let c1 = planets.iter().filter(|p| p.rashi == lagna.rashi).count();
    let c7 = planets.iter().filter(|p| p.rashi == (lagna.rashi + 6) % 12).count();
    let start_rashi = if c7 > c1 {
        (lagna.rashi + 6) % 12
    } else {
        lagna.rashi
    };
    let ninth_from_start = (start_rashi + 8) % 12;
    let nar_direct = matches!(ninth_from_start, 0 | 1 | 2 | 6 | 7 | 8);
    let jump = match start_rashi % 3 {
        0 => 1,
        1 => 5,
        _ => 4,
    };
    let mut nar_seq = Vec::with_capacity(12);
    let mut seen = [false; 12];
    let mut cur = start_rashi;
    for _ in 0..12 {
        while seen[cur] {
            cur = (cur + 1) % 12;
        }
        seen[cur] = true;
        let lord_rashi = planets[RASHI_LORD_IDX[cur]].rashi;
        let odd_footed = matches!(cur, 0 | 1 | 2 | 6 | 7 | 8);
        let dist = if odd_footed {
            (lord_rashi + 12 - cur) % 12
        } else {
            (cur + 12 - lord_rashi) % 12
        };
        let yrs = if dist == 0 { 12.0 } else { dist as f64 };
        nar_seq.push((cur, yrs));
        cur = if nar_direct {
            (cur + jump) % 12
        } else {
            (cur + 12 - jump) % 12
        };
    }
    let nar_total: f64 = nar_seq.iter().map(|(_, y)| *y).sum();
    let narayana = DashaSystemResult {
        system_name: "Narayana Dasha".to_string(),
        description: "Phalit Rashi Dasha starting from stronger of Lagna/7th house".to_string(),
        total_years: nar_total,
        mahadashas: build_rashi_dasha(birth_jd, now_jd, birth.tz_offset, &nar_seq, nar_direct),
    };

    // 6. Tribhagi Dasha (40-year 1/3rd scaled Vimshottari repeated for 100+ years)
    let tribhagi = DashaSystemResult {
        system_name: "Tribhagi Dasha".to_string(),
        description: "40-year 1/3rd scaled Vimshottari cycle repeated for 100+ years (5-level)".to_string(),
        total_years: 40.0,
        mahadashas: build_nak(&TRIBHAGI_LORDS, nak_idx % 9, balance, 40.0),
    };

    // 7. Kaalchakra Dasha (Parashara's Savya/Apasavya Nakshatra-Pada Rashi Dasha)
    let kaalchakra = build_kaalchakra_dasha(birth_jd, now_jd, birth.tz_offset, moon_lon);

    vec![vimshottari, yogini, ashtottari, tribhagi, kaalchakra, chara, narayana]
}

/// Classical BPHS Kaalchakra Dasha (Savya & Apasavya 9-sign Navamsha sequences with Deha & Jeeva)
fn build_kaalchakra_dasha(
    birth_jd: f64,
    now_jd: f64,
    tz_offset: f64,
    moon_lon: f64,
) -> DashaSystemResult {
    const KC_YEARS: [f64; 12] = [7.0, 16.0, 9.0, 21.0, 5.0, 9.0, 16.0, 7.0, 10.0, 4.0, 4.0, 10.0];
    const SAVYA: [[usize; 9]; 4] = [
        [0, 1, 2, 3, 4, 5, 6, 7, 8],   // Pada 1 (100y)
        [9, 10, 11, 7, 6, 5, 3, 4, 2], // Pada 2 (85y)
        [1, 0, 11, 10, 9, 8, 0, 1, 2], // Pada 3 (83y)
        [3, 4, 5, 6, 7, 8, 9, 10, 11], // Pada 4 (86y)
    ];
    const APASAVYA: [[usize; 9]; 4] = [
        [8, 9, 10, 11, 0, 1, 2, 4, 3], // Pada 1 (86y)
        [5, 6, 7, 8, 9, 10, 11, 0, 1], // Pada 2 (83y)
        [2, 4, 3, 5, 6, 7, 11, 10, 9], // Pada 3 (85y)
        [8, 7, 6, 5, 4, 3, 2, 1, 0],   // Pada 4 (100y)
    ];

    let nak_span = 360.0 / 27.0;
    let pada_span = 360.0 / 108.0;
    let nak_idx = (moon_lon / nak_span).floor() as usize % 27;
    let pada_idx = (((moon_lon % nak_span) / pada_span).floor() as usize).min(3);
    let is_savya = (nak_idx / 3) % 2 == 0;
    let seq = if is_savya { SAVYA[pada_idx] } else { APASAVYA[pada_idx] };

    let paramayus: f64 = seq.iter().map(|&r| KC_YEARS[r]).sum();
    let pada_elapsed_frac = (moon_lon % pada_span) / pada_span;
    let elapsed_yrs = paramayus * pada_elapsed_frac;

    // Locate starting sign & remaining balance in the 9-sign sequence
    let mut acc = 0.0;
    let mut start_pos = 0usize;
    let mut first_rem_yrs = KC_YEARS[seq[0]];
    for (idx, &r) in seq.iter().enumerate() {
        let y = KC_YEARS[r];
        if elapsed_yrs < acc + y || idx == 8 {
            start_pos = idx;
            first_rem_yrs = (acc + y - elapsed_yrs).max(0.05);
            break;
        }
        acc += y;
    }

    let deha = RASHI_NAMES[seq[0]].split(' ').next().unwrap_or("");
    let jeeva = RASHI_NAMES[seq[8]].split(' ').next().unwrap_or("");
    let group_label = if is_savya { "Savya" } else { "Apasavya" };

    let target_end_jd = birth_jd + 105.0 * DAYS_PER_YEAR;
    let mut cursor = birth_jd;
    let mut mahas = Vec::new();
    let mut step = 0usize;

    while cursor < target_end_jd && step < 27 {
        let pos = (start_pos + step) % 9;
        let r = seq[pos];
        let full_yrs = KC_YEARS[r];
        let md_yrs = if step == 0 { first_rem_yrs } else { full_yrs };
        let md_start = cursor;
        let md_end = md_start + md_yrs * DAYS_PER_YEAR;
        let md_current = now_jd >= md_start && now_jd < md_end;

        // Antardashas proportional to the 9 signs of the cycle
        let mut ad_cursor = md_start;
        let mut subs = Vec::with_capacity(9);
        for a_step in 0..9 {
            let ar = seq[(pos + a_step) % 9];
            let ad_yrs = md_yrs * (KC_YEARS[ar] / paramayus);
            let ad_start = ad_cursor;
            let ad_end = ad_start + ad_yrs * DAYS_PER_YEAR;
            let ad_current = now_jd >= ad_start && now_jd < ad_end;
            subs.push(DashaPeriod {
                lord: RASHI_NAMES[ar].to_string(),
                start_date: fmt_jd_date(ad_start, tz_offset),
                end_date: fmt_jd_date(ad_end, tz_offset),
                start_datetime: fmt_jd_hm(ad_start, tz_offset),
                end_datetime: fmt_jd_hm(ad_end, tz_offset),
                start_jd: ad_start,
                end_jd: ad_end,
                duration_years: (ad_yrs * 100.0).round() / 100.0,
                raw_start_yr: None,
                raw_end_yr: None,
                balance_hms: None,
                is_current: ad_current,
                sub_periods: Vec::new(),
            });
            ad_cursor = ad_end;
        }

        mahas.push(DashaPeriod {
            lord: RASHI_NAMES[r].to_string(),
            start_date: fmt_jd_date(md_start, tz_offset),
            end_date: fmt_jd_date(md_end, tz_offset),
            start_datetime: fmt_jd_hm(md_start, tz_offset),
            end_datetime: fmt_jd_hm(md_end, tz_offset),
            start_jd: md_start,
            end_jd: md_end,
            duration_years: (md_yrs * 100.0).round() / 100.0,
            raw_start_yr: None,
            raw_end_yr: None,
            balance_hms: None,
            is_current: md_current,
            sub_periods: subs,
        });
        cursor = md_end;
        step += 1;
    }

    DashaSystemResult {
        system_name: "Kaalchakra Dasha".to_string(),
        description: format!(
            "{} Pada {} (Paramayus {}y · Deha: {} · Jeeva: {})",
            group_label,
            pada_idx + 1,
            paramayus as i32,
            deha,
            jeeva
        ),
        total_years: paramayus,
        mahadashas: mahas,
    }
}

/// 1-year Mudda Dasha for Tajaka Varshaphala
pub fn compute_mudda_dasha(start_date: NaiveDate, moon_lon: f64) -> Vec<DashaPeriod> {
    use chrono::Datelike;
    let start_jd = swisseph::date::julday(
        start_date.year(),
        start_date.month() as i32,
        start_date.day() as i32,
        0.0,
        CalendarType::Gregorian,
    );
    let now_jd = now_jd_ut();
    let nak_span = 360.0 / 27.0;
    let nak_idx = (moon_lon / nak_span).floor() as usize % 27;
    let balance = 1.0 - ((moon_lon % nak_span) / nak_span);
    let mudda_lords: [(&str, f64); 9] = [
        ("Ketu", 7.0 / 120.0),
        ("Venus", 20.0 / 120.0),
        ("Sun", 6.0 / 120.0),
        ("Moon", 10.0 / 120.0),
        ("Mars", 7.0 / 120.0),
        ("Rahu", 18.0 / 120.0),
        ("Jupiter", 16.0 / 120.0),
        ("Saturn", 19.0 / 120.0),
        ("Mercury", 17.0 / 120.0),
    ];
    build_nakshatra_dasha_jd(
        start_jd,
        now_jd,
        0.0,
        &mudda_lords,
        nak_idx % 9,
        balance,
        1.0,
        0.999,
        DAYS_PER_YEAR,
    )
}
