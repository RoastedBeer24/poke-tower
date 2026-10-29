-- Cloud save sync: every write of a slot bumps its revision; new clients write only on top of the
-- revision they started from (409 + the newer save otherwise). `device` / `device_name` = last writer.
ALTER TABLE slots ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE slots ADD COLUMN device TEXT;
ALTER TABLE slots ADD COLUMN device_name TEXT;
-- Backups kept on purpose (the copy not chosen in a conflict, before a merge, before a delete).
ALTER TABLE slot_backups ADD COLUMN note TEXT;
ALTER TABLE slot_backups ADD COLUMN device_name TEXT;
