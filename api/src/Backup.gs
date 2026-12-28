/** สำรองสเปรดชีตสัปดาห์ละครั้ง เก็บ 4 ชุดล่าสุด */
var BACKUP_KEEP = 4;
var BACKUP_PREFIX = 'backup-';

function weeklyBackup() {
  withLock_(function () {
    var folder = childFolder_(DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')), 'สำรองข้อมูล');
    var name = BACKUP_PREFIX + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd-HHmmss');
    DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(name, folder);
    var files = [];
    var iterator = folder.getFiles();
    while (iterator.hasNext()) {
      var file = iterator.next();
      if (!file.isTrashed() && file.getName().indexOf(BACKUP_PREFIX) === 0) files.push(file);
    }
    files
      .sort(function (a, b) { return b.getName().localeCompare(a.getName()); })
      .slice(BACKUP_KEEP)
      .forEach(function (old) { old.setTrashed(true); });
  });
}
