# Outlook mail options

The default mail flow creates editable .eml drafts in the browser. It does not send messages and an .eml file does not store Outlook's deferred delivery time; opening or sending it from Outlook can send immediately. In **Mail wording**, load your original .eml template, then choose **Save wording**; the MIS keeps its subject, formatted body, CC, inline images, and attachments, including the questionnaire workbook. Checklist drafts personalize the company name. Reminder drafts quote the checklist and include threading headers so they stay in its thread. Set dates for the checklist and follow-ups, then create them in order. The **Personal signature** editor accepts rich paste with tables and images or loads the Outlook signature block from an .eml. Each analyst’s signature is saved in that analyst’s own MIS account.

In an individual case's **Mails** window, use **Create schedule script** for a future date. The downloaded Windows script creates the message in Classic Outlook with deferred delivery set to 10:00 Outlook local time. Run the script and confirm to queue it. A date set to today sends when the script is run. **Download .eml draft** remains an editable, unscheduled draft. The MIS cannot verify that a script was run or that Outlook delivered the message.

Bulk mail applies one mail date per type to all selected cases and saves those dates in the MIS. When you create all three mails, a blank or same-day Reminder 1 is scheduled 7 days after the checklist, and a blank or same-day Reminder 2 is scheduled 7 days after Reminder 1. Later reminder dates you enter are kept. EML files remain editable drafts and are not scheduled for delivery.

## Send one batch for many cases

On **All cases**, apply your filters, then select the checkbox in the first table column header to select all matching cases. Choose **Bulk mail** in the selection bar. Pick **All three mails for each company** or a single mail type, review the dates and CC, then choose **One Outlook batch**. The website downloads one script containing a separate personalized message for each selected company; the script asks you to select a sender if Outlook has multiple accounts and shows the total before submission. Run it once to submit the batch.

## Install the reusable Outlook launcher once

Download `MISOutlookBatchLauncher.bas` from the bulk mail window. In **Classic Outlook for Windows**, press **Alt+F11**, choose **File → Import File**, select the `.bas` file, save the Outlook VBA project, and close the editor. Run **RunLatestMISBatch** from **Developer → Macros** or with **Alt+F8**. The macro finds the newest `MIS-Outlook-*.vbs` in your Windows Downloads folder, shows its path for confirmation, and launches it. For each new batch, create and download a fresh script from MIS, then run the saved macro. The macro is installed once; each downloaded script carries that batch's recipients, messages, attachments, and dates.

VBA macros work in **Classic Outlook for Windows**; Microsoft marks them unsupported in New Outlook in its [feature comparison](https://support.microsoft.com/en-us/outlook/getstarted/feature-comparison-between-new-outlook-and-classic-outlook). For installation, see the [Outlook macro instructions](https://support.microsoft.com/en-us/outlook/create-a-macro-in-outlook). If your organisation blocks Outlook macros or script execution, ask IT to approve the workflow rather than weakening the security settings.

## Send through Classic Outlook

Choose **One Outlook batch** to download a Windows script for the selected messages. Run it with Classic Outlook installed and configured. If Outlook has one sending account, the script uses it. If Outlook has multiple accounts, it asks for the exact sender email once and uses that account for every message.

The script includes O. P. Jain (opjain@infomerics.com) in CC unless the address is already present. It shows a confirmation with the message count before sending. It sends messages in order; messages with a selected date are queued for 10:00 on that date. Keep Outlook open and connected for scheduled messages. The completion dialog reports messages handed to Outlook and any messages that could not be submitted; failed messages are saved as drafts when possible.

Outlook or your organisation’s security policy may still show a programmatic-send warning. Follow that prompt according to your organisation’s policy; the script does not bypass it. The script runs locally and does not store Outlook credentials in the MIS.

## Committee timers

After **Committee held: start timers**, the selected cases move out of the Committee basket into Deadlines. They stay visible there while timers are active, including for a future committee date, until the website upload is recorded.

## Optional Microsoft Graph integration

Graph is not implemented in this static GitHub Pages build. Direct browser-based sending through Graph would require an Entra app registration and organisation approval for delegated mail permissions. Never put a client secret in this repository or browser code.
