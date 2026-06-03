// 푸시업 기록을 구글 시트에 저장하고 오늘 목표·누적을 회신하는 Apps Script 웹앱
function getSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
  }
  return sh;
}

function todayKey_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function dateKeyOf_(cell) {
  if (cell instanceof Date) {
    return Utilities.formatDate(cell, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(cell).slice(0, 10);
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function todayCumulative_() {
  var log = getSheet_('Log', ['시각', '세트개수', '그날누적']);
  var today = todayKey_();
  var data = log.getDataRange().getValues();
  var sum = 0, has = false;
  for (var i = 1; i < data.length; i++) {
    if (dateKeyOf_(data[i][0]) === today) {
      sum += Number(data[i][1]) || 0;
      has = true;
    }
  }
  return { sum: sum, has: has };
}

function todayGoal_() {
  var goals = getSheet_('Goals', ['날짜', '목표']);
  var today = todayKey_();
  var data = goals.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).slice(0, 10) === today) {
      return Number(data[i][1]) || 0;
    }
  }
  return null;
}

function doGet() {
  var c = todayCumulative_();
  return json_({ goal: todayGoal_(), cumulative: c.sum, hasRecord: c.has });
}

function doPost(e) {
  var body = JSON.parse(e.postData.contents);

  if (body.action === 'setGoal') {
    var goals = getSheet_('Goals', ['날짜', '목표']);
    var today = todayKey_();
    var data = goals.getDataRange().getValues();
    var goal = Number(body.goal) || 0;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).slice(0, 10) === today) {
        goals.getRange(i + 1, 2).setValue(goal);
        return json_({ ok: true, goal: goal });
      }
    }
    goals.appendRow([today, goal]);
    return json_({ ok: true, goal: goal });
  }

  if (body.action === 'logSet') {
    var log = getSheet_('Log', ['시각', '세트개수', '그날누적']);
    var before = todayCumulative_();
    var count = Number(body.count) || 0;
    var cumulative = before.sum + count;
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    log.appendRow([now, count, cumulative]);
    return json_({ ok: true, cumulative: cumulative });
  }

  return json_({ ok: false, error: 'unknown action' });
}
