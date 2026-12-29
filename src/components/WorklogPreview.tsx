"use client";

import { TEMPLATE_NOTES, TEMPLATE_TITLE } from "@/lib/excel-exporter";
import type { WorklogConfig, WorklogResult } from "@/lib/types";

interface WorklogPreviewProps {
  config: WorklogConfig;
  result: WorklogResult;
}

export function WorklogPreview({ config, result }: WorklogPreviewProps) {
  const trimmedName = config.name.trim();
  const trimmedDept = config.department.trim();
  const rowIndices = Array.from({ length: result.totalDataRows }, (_, i) => i);

  return (
    <div className="worklog-sheet rounded-2xl p-3 sm:p-5">
      <table className="worklog-table" aria-label="工作日誌表預覽">
        <colgroup>
          <col style={{ width: "10.2%" }} />
          <col style={{ width: "6.2%" }} />
          <col style={{ width: "13.2%" }} />
          <col style={{ width: "9.4%" }} />
          <col style={{ width: "9.2%" }} />
          <col style={{ width: "14.6%" }} />
          <col style={{ width: "37.2%" }} />
        </colgroup>
        <tbody>
          {/* Row 1: 標題 */}
          <tr>
            <td colSpan={7} className="title-cell">
              {TEMPLATE_TITLE}
            </td>
          </tr>

          {/* Row 2 */}
          <tr>
            <td className="meta-cell text-left whitespace-nowrap">□學校經費</td>
            <td className="meta-cell" />
            <td colSpan={5} className="meta-cell text-left">
              單位名稱：資訊科學系
            </td>
          </tr>

          {/* Row 3 */}
          <tr>
            <td colSpan={3} className="meta-cell text-left whitespace-nowrap">
              □國家科學及技術委員會計畫
            </td>
            <td colSpan={2} className="meta-cell text-left whitespace-nowrap">
              □教育部計畫
            </td>
            <td className="meta-cell text-left whitespace-nowrap">
              □其他計畫：
            </td>
            <td className="meta-cell text-left">計畫名稱：</td>
          </tr>

          {/* Row 4 */}
          <tr>
            <td colSpan={2} className="meta-cell text-left whitespace-nowrap">
              計畫代號：
            </td>
            <td className="meta-cell" />
            <td className="meta-cell text-left whitespace-nowrap">□大學部</td>
            <td className="meta-cell text-center whitespace-nowrap">
              □研究所
            </td>
            <td className="meta-cell" />
            <td className="meta-cell" />
          </tr>

          {/* Row 5: 姓名 (C5) / 系所班級 (D5:G5) */}
          <tr>
            <td colSpan={2} className="meta-cell text-left">
              姓名：
            </td>
            <td className="meta-cell text-center font-medium">
              {trimmedName ? (
                <span>{trimmedName}</span>
              ) : (
                <span className="no-print text-black/40 text-[10px]">
                  （未填寫）
                </span>
              )}
            </td>
            <td colSpan={4} className="meta-cell text-left">
              {trimmedDept ? `□系所班級：${trimmedDept}` : "□系所班級："}
            </td>
          </tr>

          {/* Row 6 */}
          <tr>
            <td className="meta-cell" />
            <td className="meta-cell" />
            <td className="meta-cell" />
            <td colSpan={4} className="meta-cell text-left">
              □校外人士
            </td>
          </tr>

          {/* Row 7: 欄位表頭 */}
          <tr>
            <th colSpan={2} className="header-cell">
              工作日期
            </th>
            <th className="header-cell" style={{ fontSize: "9.5px" }}>
              起訖時間
              <br />
              (時:分-時:分)
            </th>
            <th className="header-cell">工作時數</th>
            <th className="header-cell">累計時數</th>
            <th className="header-cell">簽到</th>
            <th className="header-cell">
              工作事項（4小時以上請註明用餐時間）
            </th>
          </tr>

          {/* Rows 8 ~ 8+totalDataRows-1 */}
          {rowIndices.map((idx) => {
            const entry = result.entries[idx];
            return (
              <tr key={entry ? entry.entryId : `empty-${idx}`}>
                <td className="data-cell tabular-nums">
                  {entry ? entry.dateDisplay : ""}
                </td>
                <td className="data-cell">
                  {entry ? entry.weekdayDisplay : ""}
                </td>
                <td className="data-cell tabular-nums">
                  {entry ? entry.timeRange : ""}
                </td>
                <td className="data-cell tabular-nums">
                  {entry ? entry.hours : ""}
                </td>
                <td className="data-cell tabular-nums">
                  {entry ? entry.cumulativeHours : ""}
                </td>
                <td className="data-cell" />
                <td className="data-cell">{entry ? entry.description : ""}</td>
              </tr>
            );
          })}

          {/* Notes Row */}
          <tr>
            <td colSpan={7} className="notes-cell">
              {TEMPLATE_NOTES}
            </td>
          </tr>

          {/* Signature Row */}
          <tr>
            <td colSpan={4} className="sig-cell">
              承辦人：
            </td>
            <td colSpan={3} className="sig-cell">
              計畫主持人/單位主管：
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
