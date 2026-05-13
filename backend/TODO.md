# Backend TODO

- [ ] Fix 401 on POST /api/auth/login/ by ensuring JWT authentication uses `email` instead of `username` in SmartTVETTokenSerializer.
- [ ] Retest admin login after fix.
- [ ] If still failing, add temporary logging / improve error responses for missing/incorrect credential fields.

