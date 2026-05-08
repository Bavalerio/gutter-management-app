-- Rename role 'operario' to 'member' across all existing profiles
UPDATE profiles SET role = 'member' WHERE role = 'operario';

-- Update the column default so new users get 'member' by default
ALTER TABLE profiles ALTER COLUMN role SET DEFAULT 'member';
