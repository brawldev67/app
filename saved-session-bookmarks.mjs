// Public viewer IDs only. The original observation and its restored archive
// were issued separate viewer IDs for the same Pinball Dreams recording.
const moved=new Map([
  ['spectate/5a096426-89b0-4bfb-9615-3ce13eb2250f','19a4ea12-6c05-4858-9978-3b35225ee914'],
]);

export function archivedBookmark(kind,id){return moved.get(kind+'/'+id);}
