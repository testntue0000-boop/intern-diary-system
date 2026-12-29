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
  it("generates a valid .xlsx with split-day rows, dinner meal note, and targetHours cap while keeping 20 rows", async () => {
    const timetable = createEmptyTimetable();
    // 週二 (12/1): 只勾早上 -> 13:00 - 22:00 (8h, 17:00 - 18:00 用餐)
    timetable[2] = {
      morningBusy: true,
      afternoonBusy: false,
      eveningBusy: false,
    };
    // 週三 (12/2): 只勾下午 -> 拆兩列 8:00 - 12:00 (4h) + 18:00 - 22:00 (4h)
    timetable[3] = {
      morningBusy: false,
      afternoonBusy: true,
      eveningBusy: false,
    };

    const config: WorklogConfig = {
      name: "王小明",
      department: "資訊科學系 三年級",
      targetHours: 22, // 8 (Tue) + 4 (Wed AM) + 4 (Wed PM) + 6 (Thu trimmed 8:00-15:00) = 22h
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable,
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
    expect(sheet.getCell("C5").value).toBe("王小明");
    expect(sheet.getCell("D5").value).toBe("□系所班級：資訊科學系 三年級");

    // Row 8 (12/1 Tue): 13:00 - 22:00, 8h, dinner meal note
    expect(sheet.getCell("A8").numFmt).toBe('m"月"d"日"');
    expect(sheet.getCell("B8").value).toBe("(二)");
    expect(sheet.getCell("C8").value).toBe("13:00 - 22:00");
    expect(sheet.getCell("D8").value).toBe(8);
    expect(sheet.getCell("E8").value).toMatchObject({ formula: "D8", result: 8 });
    expect(sheet.getCell("G8").value).toBe(
      "協助計畫事項（17:00 - 18:00 用餐）"
    );

    // Rows 9 & 10 (12/2 Wed split into 2 rows): 8:00-12:00 (4h) & 18:00-22:00 (4h)
    expect(sheet.getCell("B9").value).toBe("(三)");
    expect(sheet.getCell("C9").value).toBe("8:00 - 12:00");
    expect(sheet.getCell("D9").value).toBe(4);
    expect(sheet.getCell("E9").value).toMatchObject({
      formula: "E8+D9",
      result: 12,
    });
    expect(sheet.getCell("G9").value).toBe("協助計畫事項");

    expect(sheet.getCell("B10").value).toBe("(三)");
    expect(sheet.getCell("C10").value).toBe("18:00 - 22:00");
    expect(sheet.getCell("D10").value).toBe(4);
    expect(sheet.getCell("E10").value).toMatchObject({
      formula: "E9+D10",
      result: 16,
    });
    expect(sheet.getCell("G10").value).toBe("協助計畫事項");

    // Row 11 (12/3 Thu trimmed to 6h): 8:00 - 15:00, 6h, cum 22, lunch meal note
    expect(sheet.getCell("B11").value).toBe("(四)");
    expect(sheet.getCell("C11").value).toBe("8:00 - 15:00");
    expect(sheet.getCell("D11").value).toBe(6);
    expect(sheet.getCell("E11").value).toMatchObject({
      formula: "E10+D11",
      result: 22,
    });
    expect(sheet.getCell("G11").value).toBe(
      "協助計畫事項（12:00 - 13:00 用餐）"
    );

    // Padded to 20 rows (notes at 28, sig at 29)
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
    expect(sheet.getCell("C29").value).toBe("8:00 - 17:00");
    expect(sheet.getCell("E29").value).toMatchObject({
      formula: "E28+D29",
      result: 176,
    });
    expect(sheet.getCell("A30").value).toBe(TEMPLATE_NOTES);
    expect(sheet.getCell("A31").value).toBe("承辦人：");
    expect(sheet.getCell("E31").value).toBe("計畫主持人/單位主管：");
  });
});
