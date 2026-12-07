-- The tower overhaul: the story is gone, one save per account, every save starts over (no exceptions).
-- Saves, their backups and the trainer cards built from them are removed; accounts and friends stay.
DELETE FROM slots;
DELETE FROM slot_backups;
DELETE FROM profiles;
