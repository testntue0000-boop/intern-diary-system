import ExcelJS from "exceljs";
import type { WorklogConfig, WorklogResult } from "./types";
import { buildExportFilename, generateWorklog } from "./worklog-calculator";

export const TEMPLATE_TITLE =
  "國立臺北教育大學計畫兼任人員、臨時工(工讀生)工作日誌表";

export const TEMPLATE_NOTES =
  "註：\n" +
  "1.工作時數一天以不超過8小時為原則，其用餐時間請務必扣除。若有特殊情形，請註明原因。每工作4小時應休息30分鐘，每週不得超過40小時，每工作7日必須休息2日，請用人單位依規定辦理。\n" +
  "2.核章流程說明如下：\n" +
  "(1)計畫經費(國科會計畫、教育部計畫、其他計畫)：承辦人→計畫主持人。\n" +
  "(2)學校經費：承辦人→單位主管。";

const BLACK_THIN: Partial<ExcelJS.Border> = {
  style: "thin",
  color: { argb: "FF000000" },
};

const GRAY_THIN: Partial<ExcelJS.Border> = {
  style: "thin",
  color: { argb: "FFA6A6A6" },
};

const BASE_FONT_NAME = "PMingLiU";

function applyRangeBorder(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
  innerBorder: Partial<ExcelJS.Border>,
  outerBorder: Partial<ExcelJS.Border>
) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = sheet.getCell(r, c);
      cell.border = {
        top: r === startRow ? outerBorder : innerBorder,
        bottom: r === endRow ? outerBorder : innerBorder,
        left: c === startCol ? outerBorder : innerBorder,
        right: c === endCol ? outerBorder : innerBorder,
      };
    }
  }
}

/**
 * 依據設定產出完整還原範本格式的 ExcelJS Workbook
 */
export function buildWorklogWorkbook(
  config: WorklogConfig,
  precomputedResult?: WorklogResult
): ExcelJS.Workbook {
  const result = precomputedResult ?? generateWorklog(config);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "國立臺北教育大學工讀生工作日誌產生系統";
  workbook.created = new Date();

  const totalDataRows = result.totalDataRows;
  const sheetName = `${config.month}月工作日誌`;
  const sheet = workbook.addWorksheet(sheetName, {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      // 26 列以內單頁完整容納；超過 26 列（如大量同日拆兩列）自動分頁維持清晰字級
      fitToHeight: totalDataRows <= 26 ? 1 : 0,
      horizontalCentered: true,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.45,
        bottom: 0.45,
        header: 0.2,
        footer: 0.2,
      },
    },
    views: [{ showGridLines: true }],
  });

  // 欄寬比照原始範本比例 [64, 43, 90, 65, 64, 103, 265]
  sheet.columns = [
    { key: "date", width: 11.5 },
    { key: "weekday", width: 7.5 },
    { key: "timeRange", width: 16 },
    { key: "hours", width: 11 },
    { key: "cumulative", width: 11 },
    { key: "sign", width: 17 },
    { key: "description", width: 44 },
  ];

  const firstDataRow = 8;
  const lastDataRow = firstDataRow + totalDataRows - 1;
  const notesRow = lastDataRow + 1;
  const signatureRow = notesRow + 1;

  // ===== Row 1: 標題 =====
  sheet.mergeCells("A1:G1");
  sheet.getRow(1).height = 26;
  const titleCell = sheet.getCell("A1");
  titleCell.value = TEMPLATE_TITLE;
  titleCell.font = { name: BASE_FONT_NAME, size: 15, bold: false };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };

  // ===== Row 2: 學校經費 / 單位名稱 =====
  sheet.getRow(2).height = 23;
  sheet.mergeCells("C2:G2");
  sheet.getCell("A2").value = "□學校經費";
  sheet.getCell("C2").value = "單位名稱：資訊科學系";

  // ===== Row 3: 計畫經費類別 / 計畫名稱 =====
  sheet.getRow(3).height = 23;
  sheet.mergeCells("A3:C3");
  sheet.mergeCells("D3:E3");
  sheet.getCell("A3").value = "□國家科學及技術委員會計畫";
  sheet.getCell("D3").value = "□教育部計畫";
  sheet.getCell("F3").value = "□其他計畫：";
  sheet.getCell("G3").value = "計畫名稱：";

  // ===== Row 4: 計畫代號 / 大學部 / 研究所 =====
  sheet.getRow(4).height = 23;
  sheet.mergeCells("A4:B4");
  sheet.getCell("A4").value = "計畫代號：";
  sheet.getCell("D4").value = "□大學部";
  sheet.getCell("E4").value = "□研究所";

  // ===== Row 5: 姓名 (C5) / 系所班級 (D5:G5) =====
  sheet.getRow(5).height = 23;
  sheet.mergeCells("A5:B5");
  sheet.mergeCells("D5:G5");
  sheet.getCell("A5").value = "姓名：";
  sheet.getCell("C5").value = config.name.trim();
  const trimmedDept = config.department.trim();
  sheet.getCell("D5").value = trimmedDept
    ? `□系所班級：${trimmedDept}`
    : "□系所班級：";

  // ===== Row 6: 校外人士 =====
  sheet.getRow(6).height = 23;
  sheet.mergeCells("D6:G6");
  sheet.getCell("D6").value = "□校外人士";

  // 表頭統一字型與對齊（Rows 2-6）
  for (let r = 2; r <= 6; r++) {
    for (let c = 1; c <= 7; c++) {
      const cell = sheet.getCell(r, c);
      cell.font = { name: BASE_FONT_NAME, size: 12 };
      cell.alignment = { horizontal: "left", vertical: "middle" };
    }
  }
  sheet.getCell("E4").alignment = { horizontal: "center", vertical: "middle" };
  sheet.getCell("C5").alignment = { horizontal: "center", vertical: "middle" };

  // ===== Row 7: 欄位表頭 =====
  sheet.getRow(7).height = 30;
  sheet.mergeCells("A7:B7");
  sheet.getCell("A7").value = "工作日期";
  sheet.getCell("C7").value = "起訖時間\n(時:分-時:分)";
  sheet.getCell("D7").value = "工作時數";
  sheet.getCell("E7").value = "累計時數";
  sheet.getCell("F7").value = "簽到";
  sheet.getCell("G7").value = "工作事項（4小時以上請註明用餐時間）";

  for (let c = 1; c <= 7; c++) {
    const cell = sheet.getCell(7, c);
    cell.font = { name: BASE_FONT_NAME, size: c === 3 ? 10 : 12 };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: c === 3,
    };
  }

  // ===== Rows 8 ~ lastDataRow: 工作日誌資料列（至少 20 列，超過則自動增加） =====
  for (let i = 0; i < totalDataRows; i++) {
    const rowNum = firstDataRow + i;
    const row = sheet.getRow(rowNum);
    row.height = 21;

    const entry = result.entries[i];
    for (let c = 1; c <= 7; c++) {
      const cell = sheet.getCell(rowNum, c);
      cell.font = { name: BASE_FONT_NAME, size: 12 };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    }

    if (entry) {
      // A 欄：使用 UTC 日期搭配「m"月"d"日"」格式，與原始 Numbers 範本第 8 列一致
      const dateCell = sheet.getCell(rowNum, 1);
      dateCell.value = new Date(
        Date.UTC(entry.year, entry.month - 1, entry.day)
      );
      dateCell.numFmt = 'm"月"d"日"';

      // B 欄：星期，例 (二)
      sheet.getCell(rowNum, 2).value = entry.weekdayDisplay;

      // C 欄：起訖時間，例 9:00 - 17:30
      sheet.getCell(rowNum, 3).value = entry.timeRange;

      // D 欄：工作時數
      const hoursCell = sheet.getCell(rowNum, 4);
      hoursCell.value = entry.hours;
      hoursCell.numFmt = "0";

      // E 欄：累計時數（寫入動態公式與預先計算值）
      const cumCell = sheet.getCell(rowNum, 5);
      cumCell.value = {
        formula: i === 0 ? `D${firstDataRow}` : `E${rowNum - 1}+D${rowNum}`,
        result: entry.cumulativeHours,
      };
      cumCell.numFmt = "0";

      // F 欄：簽到留空
      sheet.getCell(rowNum, 6).value = "";

      // G 欄：工作事項
      sheet.getCell(rowNum, 7).value = entry.description;
    }
  }

  // ===== Notes Row: 備註 =====
  sheet.mergeCells(`A${notesRow}:G${notesRow}`);
  sheet.getRow(notesRow).height = 116;
  const notesCell = sheet.getCell(`A${notesRow}`);
  notesCell.value = TEMPLATE_NOTES;
  notesCell.font = { name: BASE_FONT_NAME, size: 11.5 };
  notesCell.alignment = {
    horizontal: "left",
    vertical: "middle",
    wrapText: true,
  };

  // ===== Signature Row: 承辦人 / 計畫主持人 =====
  sheet.mergeCells(`A${signatureRow}:D${signatureRow}`);
  sheet.mergeCells(`E${signatureRow}:G${signatureRow}`);
  sheet.getRow(signatureRow).height = 26;
  const handlerCell = sheet.getCell(`A${signatureRow}`);
  handlerCell.value = "承辦人：";
  handlerCell.font = { name: BASE_FONT_NAME, size: 14 };
  handlerCell.alignment = { horizontal: "left", vertical: "middle" };

  const piCell = sheet.getCell(`E${signatureRow}`);
  piCell.value = "計畫主持人/單位主管：";
  piCell.font = { name: BASE_FONT_NAME, size: 14 };
  piCell.alignment = { horizontal: "left", vertical: "middle" };

  // ===== 套用框線（精確還原範本視覺層次） =====
  // Row 1 外框黑線
  applyRangeBorder(sheet, 1, 1, 1, 7, BLACK_THIN, BLACK_THIN);
  // Rows 2-6 內框淺灰、外框黑線（與原始預覽圖一致）
  applyRangeBorder(sheet, 2, 6, 1, 7, GRAY_THIN, BLACK_THIN);
  // Row 7 至簽章列全格實心黑線
  applyRangeBorder(sheet, 7, lastDataRow, 1, 7, BLACK_THIN, BLACK_THIN);
  applyRangeBorder(sheet, notesRow, notesRow, 1, 7, BLACK_THIN, BLACK_THIN);
  applyRangeBorder(
    sheet,
    signatureRow,
    signatureRow,
    1,
    7,
    BLACK_THIN,
    BLACK_THIN
  );

  return workbook;
}

/**
 * 產生 .xlsx 二進位 Buffer（可用於瀏覽器下載或單元測試驗證）
 */
export async function generateWorklogXlsxBuffer(
  config: WorklogConfig,
  precomputedResult?: WorklogResult
): Promise<ArrayBuffer> {
  const workbook = buildWorklogWorkbook(config, precomputedResult);
  return workbook.xlsx.writeBuffer();
}

/**
 * 瀏覽器端一鍵下載 .xlsx 檔案
 */
export async function downloadWorklogXlsx(
  config: WorklogConfig,
  precomputedResult?: WorklogResult
): Promise<string> {
  const buffer = await generateWorklogXlsxBuffer(config, precomputedResult);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const filename = buildExportFilename(config.year, config.month, config.name);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
