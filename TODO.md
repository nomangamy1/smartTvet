- [ ] Investigate failing endpoint /api/students/register/full/ (400)
- [x] Locate backend FullRegistrationView implementation
- [x] Locate frontend RegisterPage submit payload
- [x] Identify mismatch: frontend doc keys vs backend REQUIRED_DOCS
- [x] Identify missing required field: frontend does not send user_id
- [ ] Update frontend RegisterPage to send required doc keys and include user_id
- [ ] Optionally harden backend errors to show missing user_id/document fields
- [ ] Re-test POST /api/students/register/full/ until 201

