import React from "react";
import type { ChartStyle, DivisionalChart } from "../../types/jyotish";
import { NorthIndianChart } from "./NorthIndianChart";
import { SouthIndianChart } from "./SouthIndianChart";
import { EastIndianChart } from "./EastIndianChart";

interface Props {
  chart: DivisionalChart;
  style: ChartStyle;
  sav?: number[];
  size?: number;
  title?: string;
  headerRight?: React.ReactNode;
}

export const ChartView: React.FC<Props> = ({
  chart,
  style,
  sav,
  size = 310,
  title,
  headerRight,
}) => {
  return (
    <div className="card">
      <div className="card-header">
        <span>{title || `${chart.sanskrit_name}`}</span>
        {headerRight}
      </div>
      <div className="card-body" style={{ padding: 10 }}>
        {style === "north" && <NorthIndianChart chart={chart} sav={sav} size={size} />}
        {style === "south" && <SouthIndianChart chart={chart} sav={sav} size={size} />}
        {style === "east" && <EastIndianChart chart={chart} sav={sav} size={size} />}
      </div>
    </div>
  );
};
