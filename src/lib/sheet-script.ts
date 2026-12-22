export const SHEET_SCRIPT = `function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "เวลา",
      "รหัสออเดอร์",
      "ชื่อ",
      "เบอร์โทร",
      "รายการ",
      "ยอดบาท",
      "หมายเหตุ",
      "สถานะ"
    ]);
  }
  sheet.appendRow([
    body.createdAt || "",
    body.id || "",
    body.name || "",
    body.phone || "",
    body.items || "",
    body.total || "",
    body.note || "",
    body.status || ""
  ]);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
