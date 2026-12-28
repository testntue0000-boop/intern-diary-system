import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  generateWorklogXlsxBuffer,
  TEMPLATE_NOTES,
  TEMPLATE_TITLE,
} from "@/lib/excel-exporter";
import { createEmptyTimetable } from "@/lib/worklog-calculator";
import type { WorklogConfig } from "@/lib/types";

describe("excel-exporter", () => {
  it("generates a valid .xlsx stopping cleanly at targetHours (30h) while keeping 20 rows", async () => {
    const config: WorklogConfig = {
      name: "王小明",
      department: "資訊科學系 三年級",
      targetHours: 30,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    };

    const buffer = await generateWorklogXlsxBuffer(config);
    expect(buffer.byteLength).toBeGreaterThan(2000);

    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(buffer);

    const sheet = loaded.getWorksheet("12月工作日誌");
    expect(sheet).toBeDefined();
    if (!sheet) return;

    // Header checks
    expect(sheet.getCell("A1").value).toBe(TEMPLATE_TITLE);
    expect(sheet.getCell("A2").value).toBe("□學校經費");
    expect(sheet.getCell("C2").value).toBe("單位名稱：資訊科學系");
    expect(sheet.getCell("A5").value).toBe("姓名：");
    expect(sheet.getCell("C5").value).toBe("王小明");
    expect(sheet.getCell("D5").value).toBe("□系所班級：資訊科學系 三年級");
    expect(sheet.getCell("D6").value).toBe("□校外人士");
    expect(sheet.getCell("A7").value).toBe("工作日期");

    // Rows 8..10: 8h each (cum 8, 16, 24)
    expect(sheet.getCell("A8").numFmt).toBe('m"月"d"日"');
    expect(sheet.getCell("B8").value).toBe("(二)");
    expect(sheet.getCell("C8").value).toBe("9:00 - 18:00");
    expect(sheet.getCell("D8").value).toBe(8);
    expect(sheet.getCell("E8").value).toMatchObject({
      formula: "D8",
      result: 8,
    });

    // Row 11 (4th day): trimmed to 6h -> 9:00 - 16:00, cum 30
    expect(sheet.getCell("B11").value).toBe("(五)");
    expect(sheet.getCell("C11").value).toBe("9:00 - 16:00");
    expect(sheet.getCell("D11").value).toBe(6);
    expect(sheet.getCell("E11").value).toMatchObject({
      formula: "E10+D11",
      result: 30,
    });
    expect(sheet.getCell("G11").value).toBe(
      "協助計畫事項（12:00 - 13:00 用餐）"
    );

    // Row 12..27: stopped and padded blank to preserve 20-row template format
    expect(sheet.getCell("A12").value).toBeNull();
    expect(sheet.getCell("A27").value).toBeNull();
    expect(sheet.getCell("A28").value).toBe(TEMPLATE_NOTES);
    expect(sheet.getCell("A29").value).toBe("承辦人：");
    expect(sheet.getCell("E29").value).toBe("計畫主持人/單位主管：");
  });

  it("expands data rows cleanly when entries exceed 20 and leaves department blank when empty", async () => {
    const config: WorklogConfig = {
      name: "陳小華",
      department: "",
      targetHours: 176,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    };

    const buffer = await generateWorklogXlsxBuffer(config);
    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(buffer);

    const sheet = loaded.getWorksheet("12月工作日誌");
    expect(sheet).toBeDefined();
    if (!sheet) return;

    expect(sheet.getCell("C5").value).toBe("陳小華");
    expect(sheet.getCell("D5").value).toBe("□系所班級：");

    // 22 workdays -> rows 8..29 filled, notes at row 30, signature at row 31
    expect(sheet.getCell("B29").value).toBe("(四)");
    expect(sheet.getCell("E29").value).toMatchObject({
      formula: "E28+D29",
      result: 176,
    });
    expect(sheet.getCell("A30").value).toBe(TEMPLATE_NOTES);
    expect(sheet.getCell("A31").value).toBe("承辦人：");
    expect(sheet.getCell("E31").value).toBe("計畫主持人/單位主管：");
  });
});
