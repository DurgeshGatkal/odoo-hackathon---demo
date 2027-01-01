# CampusFix Website Implementation Plan

## 🎯 Goal
Create a separate website for the CampusFix application using Odoo's built-in website framework while preserving all existing functionality (complaint tracking, security, workflows, admin features).

---

## 📊 Current State Assessment

### ✅ Already Completed (Foundation)
| Component | Status |
|-----------|--------|
| Module structure (`__manifest__.py`) | ✅ Created |
| Models (`complaint.py`, `category.py`) | ✅ Created |
| Security (`groups.xml`, `ir.access.csv`) | ✅ Created |
| Data (`data.xml`) | ✅ Created |
| Views (`complaint_views.xml`, `menu_views.xml`) | ✅ Created |
| Controllers (`main.py`) | ✅ Created |
| Demo data (`demo.xml`) | ✅ Created |
| Module installed on Odoo 20 | ✅ Working |
| Odoo server running on port 8069 | ✅ Running |
| PostgreSQL database `campus` | ✅ Ready |

### 📋 Prerequisites Check
- [x] Odoo 20 installed
- [x] Module `campusfix_complaint` installed
- [x] Database `campus` accessible
- [x] Admin login working
- [ ] Website module verification needed
- [ ] New website files to be created

---

## 🏗️ Implementation Phases

### Phase 1: Preparation (Verify Environment)
**Objective**: Ensure clean state before adding website files

| Step | Action | Command/Verification |
|------|--------|---------------------|
| 1.1 | Verify website module exists | `psql -U postgres -d campus -c "SELECT name, state FROM ir_module WHERE name='website';"` |
| 1.2 | Check current menus | Login as admin → Menus should show: CampusFix, Complaints, Dashboard, Categories |
| 1.3 | Backup current config | Export `odoo.conf` and list of existing view files |
| 1.4 | Test existing functionality | Create a complaint as admin, test state transitions |

**Success Criteria**: All existing features work before adding website

---

### Phase 2: Website Templates (New Files)
**Objective**: Create Odoo website views that use your existing models

**Files to Create:**

#### 2.1 `views/website_views.xml`
*Complete XML template structure as detailed in the plan*

#### 2.2 `views/website_menu.xml` (Add website menu)
```xml
<?xml version="1.0" encoding="utf-8"?>
<odoo>
    <!-- Add website menu to CampusFix root -->
    <menuitem id="menu_website" name="Website" parent="menu_root"
              action="website.action_website" sequence="40"
              groups="base.public_user"/>
    
    <!-- Optionally: direct complaint view menu -->
    <menuitem id="menu_website_complaints" name="View Complaints" parent="menu_root"
              action="campusfix_complaint.complaint_action"
              sequence="41" groups="base.public_user, campusfix_complaint.group_student"/>
</odoo>
```

---

### Phase 3: Website Controllers (Modify Existing)
**Files to Modify:**

#### 3.1 `controllers/main.py` - Add website routes
*Add 4 new methods while keeping existing routes intact*

#### 3.2 `__manifest__.py` - Add website data
Add to the `data` list:
```python
'data': [
    'security/groups.xml',
    'security/ir.access.csv',
    'data/data.xml',
    'views/complaint_views.xml',
    'views/menu_views.xml',
    'views/website_views.xml',      # NEW
    'views/website_menu.xml',      # NEW (or add to menu_views.xml)
],
```

---

### Phase 4: Menu Integration
**Files to Modify:**

#### 4.1 `views/menu_views.xml` - Add website menu entry
Add to the existing XML (near the end, before closing `</odoo>`):
```xml
<!-- Website menu entry -->
<menuitem id="menu_website" name="Website" parent="menu_root"
          action="website.action_website" sequence="40"
          groups="base.public_user"/>
        
<!-- Website complaints view -->
<menuitem id="menu_website_complaints" name="View Complaints" parent="menu_root"
          action="campusfix_complaint.complaint_action"
          sequence="41" groups="base.public_user, campusfix_complaint.group_student"/>
```

---

### Phase 5: Testing Sequence
**Objective**: Verify no errors and all functionality works

| Phase | Test | Expected Result |
|-------|------|----------------|
| 5.1 | Restart Odoo server | No ERROR lines in log |
| 5.2 | Login as admin | CampusFix menu visible |
| 5.3 | Click "Website" menu | Odoo website page loads (no 500 error) |
| 5.4 | Visit `/campusfix` directly | Public homepage shows (or login prompt) |
| 5.5 | View complaint detail `/campusfix/complaint/1` | Detail page loads or redirects to login |
| 5.6 | Submit complaint form (as unauthenticated) | Validation works (5-char min, required fields) |
| 5.7 | Submit as admin via website | Complaint created, appears in list |
| 5.8 | Test state transitions still work | Admin/staff can still assign/start/resolve |
| 5.9 | Check dashboard still works | Graph/pivot views load |
| 5.10 | Test security - student can't modify others | AccessError still raised correctly |

**Success Criteria**: All 10 tests pass with no errors

---

### Phase 6: Deployment Considerations

#### 6.1 Production Checklist
- [ ] Test on fresh database (drop campus, recreate, install module)
- [ ] Verify all 10 tests pass
- [ ] Check mobile responsiveness (browser dev tools)
- [ ] Verify SSL/HTTPS if deploying to production
- [ ] Test with multiple concurrent users
- [ ] Verify error logging works

#### 6.2 Performance
- Website queries use `sudo()` for public routes (acceptable for read-only)
- Complaint creation goes through proper validation (your model constraints)
- Statistics use `_read_group` (efficient, already tested)

#### 6.3 Security
- Public routes only show limited data (no sensitive internal notes)
- Creation form validates same as backend (your model constraints enforced)
- Resolution requires auth='user' (logged-in only)
- Access checks mirror your existing model permissions

#### 6.4 Rollback Plan
If website causes errors:

1. Remove website routes from `main.py` (revert to original)
2. Remove website templates from `views/website_views.xml`
3. Remove website menu from `menu_views.xml`
4. Remove from `__manifest__.py` data list
5. Restart Odoo - should return to previous state
6. Test - verify all original functionality still works

**Rollback is safe because**: Website files are ADDITIONS, not modifications to existing working code.

---

## 📝 File Change Summary

| File | Action | Risk Level |
|------|--------|------------|
| `__manifest__.py` | Add 2 data entries | ✅ Low (just strings) |
| `views/menu_views.xml` | Add 2 menu items | ✅ Low (XML addition) |
| `views/website_views.xml` | Create new | ✅ Low (new file, doesn't overwrite) |
| `controllers/main.py` | Add 4 methods | ✅ Medium (add only, don't modify existing) |
| `data/data.xml` | No changes needed | ✅ None |
| `demo/demo.xml` | No changes needed | ✅ None |
| `security/groups.xml` | No changes needed | ✅ None |
| `security/ir.access.csv` | No changes needed | ✅ None |

**Total risk**: **LOW** - All changes are additive, none modify existing working code

---

## 🧪 Error Prevention Checklist

### Before Starting:
- [ ] Backup current working setup
- [ ] Test all existing features work
- [ ] Ensure Odoo server is stable

### During Implementation:
- [ ] Restart Odoo after EACH new file addition
- [ ] Check server logs for ERROR lines
- [ ] Test functionality before moving to next step
- [ ] Don't modify existing files - only ADD new

### After Completion:
- [ ] Run all 10 test scenarios
- [ ] Test as different user roles (admin/student/guest)
- [ ] Verify mobile responsive view
- [ ] Test form validation errors
- [ ] Verify rollback works (optional but recommended)

---

## 🎯 Success Definition

**You'll know the implementation is successful when**:

1. ✅ `http://localhost:8069/campusfix` loads without errors
2. ✅ Public can view complaint list (read-only)
3. ✅ Public can submit new complaints (with proper validation)
4. ✅ Admin can still use all original features (assign, start, resolve)
5. ✅ Dashboard/graph views still work
6. ✅ Security model unchanged (students can't modify others' complaints)
7. ✅ No Python tracebacks in server logs
8. ✅ Form validation matches backend (5-char subject min, required fields)

**If ALL 7 criteria pass**: Implementation is complete and successful! 🎉

---

## 📞 Next Step

**Shall I proceed with Phase 1 (Preparation/Verification), or would you like to review any part of this plan first?**

---
*Plan generated for CampusFix Odoo 20 website implementation*
*Compatible with existing module: campusfix_complaint v20.0.1.0.0*
*Requires: Odoo 20, PostgreSQL 19+, Python 3.12+*