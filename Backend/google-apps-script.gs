/**
 * Google Apps Script email webhook for Blum Backend.
 *
 * Setup:
 * 1. Go to https://script.google.com signed in as blummtl@gmail.com.
 * 2. Create a new project and paste this file into Code.gs.
 * 3. Go to Project Settings -> Script properties -> Add script property:
 *      Property: WEBHOOK_SECRET
 *      Value:    <a strong random string> (same value as EMAIL_WEBHOOK_SECRET in Render / .env)
 * 4. Run testSendEmail() once from the editor to grant Gmail sending permission.
 * 5. Click Deploy -> New deployment -> Select type: Web app
 *      - Execute as: Me (blummtl@gmail.com)
 *      - Who has access: Anyone
 * 6. Copy the Web app URL (ends in /exec) and set EMAIL_WEBHOOK_URL in Render / Backend/.env.
 */

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Missing request body' });
    }

    var expectedSecret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
    if (!expectedSecret) {
      return jsonResponse({ ok: false, error: 'WEBHOOK_SECRET is not configured in Script Properties' });
    }

    var data = JSON.parse(e.postData.contents);
    if (!data.secret || data.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    var to = data.to;
    var subject = data.subject;
    var textBody = data.text || 'New notification from Blum Store.';
    var htmlBody = data.html || '';

    if (!to || !subject) {
      return jsonResponse({ ok: false, error: 'Missing required fields: to, subject' });
    }

    var options = {
      name: 'Blum Store',
      htmlBody: htmlBody,
    };

    if (data.replyTo) {
      options.replyTo = data.replyTo;
    }

    MailApp.sendEmail(to, subject, textBody, options);
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

/**
 * Run this once manually in the Apps Script editor to approve permissions and verify delivery.
 */
function testSendEmail() {
  var myEmail = Session.getActiveUser().getEmail();
  MailApp.sendEmail(myEmail, 'Blum Webhook Test', 'Your Google Apps Script email webhook is working!');
}
