use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::ops::Deref;

/// Minimal shim for `memmap2::Mmap` so `swisseph-rs` with `embedded-ephe`
/// compiles for `wasm32-unknown-unknown` without OS `mmap` syscalls.
pub struct Mmap(Vec<u8>);

impl Mmap {
    /// Reads the entire file into memory.
    ///
    /// # Safety
    /// Matches `memmap2::Mmap::map(&File)` signature; safe for static ephemeris files.
    pub unsafe fn map(mut file: &File) -> std::io::Result<Self> {
        let _ = file.seek(SeekFrom::Start(0));
        let mut buf = Vec::new();
        file.read_to_end(&mut buf)?;
        Ok(Self(buf))
    }
}

impl Deref for Mmap {
    type Target = [u8];

    fn deref(&self) -> &[u8] {
        &self.0
    }
}
