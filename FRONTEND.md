# SmartTVET Frontend Component Guide

**Version:** 1.0.0
**Framework:** React 18.x
**Styling:** Inline CSS-in-JS with role-based theming

## 📋 Table of Contents

- [Project Structure](#project-structure)
- [State Management](#state-management)
- [Styling Conventions](#styling-conventions)
- [Component Patterns](#component-patterns)
- [Routing & Navigation](#routing--navigation)
- [API Integration](#api-integration)
- [Role-Based Features](#role-based-features)
- [Best Practices](#best-practices)

## 🏗️ Project Structure

```
frontend/src/
├── components/           # Reusable UI components
│   ├── DashboardLayout.jsx    # Main layout wrapper
│   ├── ProtectedRoute.jsx     # Route protection
│   ├── AIAdvisor.jsx          # AI coaching component
│   └── NotificationBell.jsx   # Notification dropdown
├── pages/               # Page-level components (role-based)
│   ├── StudentDashboard.jsx   # Student home
│   ├── TrainerDashboard.jsx   # Trainer/HOD home
│   ├── PrincipalDashboard.jsx # Principal home
│   └── [Feature]Page.jsx      # Feature-specific pages
├── context/             # React Context providers
│   └── AuthContext.jsx        # Authentication state
├── api.js               # API client configuration
├── App.jsx              # Main app with routing
└── index.js             # App entry point
```

### Component Categories

- **Pages**: Full-screen components representing routes (e.g., `StudentDashboard.jsx`)
- **Components**: Reusable UI elements (e.g., `DashboardLayout.jsx`)
- **Context**: State management providers (e.g., `AuthContext.jsx`)

## 🗂️ State Management

### AuthContext

Centralized authentication state using React Context.

```jsx
import { useAuth } from '../context/AuthContext';

function MyComponent() {
  const { user, login, logout, loading } = useAuth();

  // Access current user
  console.log(user.role); // 'STUDENT', 'TRAINER', etc.

  // Login user
  await login(email, password);

  // Logout user
  await logout();
}
```

#### AuthContext API

```jsx
const authContext = {
  user: User | null,           // Current user object
  loading: boolean,           // Initial load state
  login: (email, password) => Promise<User>,
  logout: () => Promise<void>,
  loadUser: () => Promise<void> // Refresh user data
};
```

#### User Object Structure

```jsx
{
  id: 1,
  username: "student@example.com",
  email: "student@example.com",
  first_name: "John",
  last_name: "Doe",
  role: "STUDENT",           // STUDENT, TRAINER, HOD, REGISTRAR, PRINCIPAL, etc.
  department: "Electrical Engineering",
  is_active: true
}
```

### Local Component State

Use `useState` for component-specific state:

```jsx
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);
```

## 🎨 Styling Conventions

### S Object Pattern

All styles defined in a `S` object at the top of components:

```jsx
const S = {
  card: {
    background: '#080e1c',
    border: '1px solid #111e30',
    borderRadius: 12,
    padding: 18
  },
  title: {
    fontSize: '1.2rem',
    fontWeight: 700,
    color: '#fff',
    marginBottom: 16
  },
  button: (variant) => ({
    padding: '8px 16px',
    borderRadius: 8,
    border: 'none',
    cursor: 'pointer',
    background: variant === 'primary' ? '#3b82f6' : '#374151',
    color: '#fff'
  })
};
```

### Role-Based Colors

Consistent color theming based on user roles:

```jsx
const ROLE_COLORS = {
  PRINCIPAL: { primary: '#f59e0b', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.2)' },
  TRAINER:   { primary: '#3b82f6', bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.2)' },
  STUDENT:   { primary: '#00d4aa', bg: 'rgba(0,212,170,0.1)', border: 'rgba(0,212,170,0.2)' },
  REGISTRAR: { primary: '#a78bfa', bg: 'rgba(167,139,250,0.1)', border: 'rgba(167,139,250,0.2)' },
  HOD:       { primary: '#f472b6', bg: 'rgba(244,114,182,0.1)', border: 'rgba(244,114,182,0.2)' }
};
```

### Typography

```jsx
const FONTS = {
  primary: "'DM Sans', sans-serif",
  heading: "'Syne', sans-serif"
};

const TYPOGRAPHY = {
  h1: { fontFamily: FONTS.heading, fontSize: '1.5rem', fontWeight: 800, color: '#fff' },
  h2: { fontFamily: FONTS.heading, fontSize: '1.2rem', fontWeight: 700, color: '#fff' },
  body: { fontFamily: FONTS.primary, fontSize: '0.9rem', color: '#cbd5e1' },
  caption: { fontFamily: FONTS.primary, fontSize: '0.75rem', color: '#4a6080' }
};
```

### Spacing Scale

```jsx
const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48
};
```

## 🧩 Component Patterns

### Dashboard Layout Wrapper

All dashboard pages use `DashboardLayout`:

```jsx
import DashboardLayout from '../components/DashboardLayout';

const navItems = [
  { icon: '⬡', label: 'Home', path: '/dashboard/student' },
  { icon: '📊', label: 'Results', path: '/dashboard/student/assessment' },
  { icon: '📅', label: 'Attendance', path: '/dashboard/student/attendance' }
];

export default function StudentDashboard() {
  return (
    <DashboardLayout
      navItems={navItems}
      title="Student Dashboard"
      subtitle="Welcome back, track your progress"
    >
      {/* Page content */}
    </DashboardLayout>
  );
}
```

### Data Loading Pattern

```jsx
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);

useEffect(() => {
  const loadData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/endpoint/');
      setData(response.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  loadData();
}, []);
```

### Error Handling

```jsx
{error && (
  <div style={S.error}>
    <span>⚠️</span> {error}
  </div>
)}
```

### Loading States

```jsx
{loading ? (
  <div style={S.loading}>
    <div style={S.spinner} />
    Loading...
  </div>
) : (
  /* Content */
)}
```

## 🧭 Routing & Navigation

### Route Structure

```
/dashboard/{role}/{feature}
/dashboard/{role}              # Main dashboard
/dashboard/{role}/{module}     # Module-specific pages
```

### Role Constants

```jsx
const PRINCIPAL_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL'];
const MANAGEMENT_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'];
const STAFF_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR'];
const FINANCE_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'FINANCE_OFFICER', 'REGISTRAR'];
const ALL_STAFF = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR', 'FINANCE_OFFICER'];
```

### Protected Routes

```jsx
<Route path="/dashboard/admin"
  element={
    <ProtectedRoute allowedRoles={PRINCIPAL_ROLES}>
      <AdminPage />
    </ProtectedRoute>
  }
/>
```

### Navigation

```jsx
import { useNavigate } from 'react-router-dom';

const navigate = useNavigate();
navigate('/dashboard/student/assessment');
```

## 🔗 API Integration

### API Client Setup

Centralized in `api.js` with automatic token handling:

```javascript
import api from '../api';

// GET request
const data = await api.get('/students/me/');

// POST request
const result = await api.post('/students/register/', formData);

// PUT request
await api.put('/students/me/', updateData);

// DELETE request
await api.delete('/students/me/');
```

### Auth API

```javascript
import { authApi } from '../api';

// Login
const user = await authApi.login(email, password);

// Get current user
const user = await authApi.me();

// Change password
await authApi.changePassword({
  old_password: 'old',
  new_password: 'new'
});

// Get audit logs
const logs = await authApi.auditLogs();
```

### Error Handling

```jsx
try {
  const response = await api.get('/endpoint/');
} catch (error) {
  if (error.response?.status === 401) {
    // Token expired, handled by interceptor
  } else if (error.response?.status === 403) {
    // Permission denied
    setError('You do not have permission to perform this action');
  } else {
    // Other errors
    setError(error.response?.data?.message || 'An error occurred');
  }
}
```

## 👥 Role-Based Features

### Role Detection

```jsx
const { user } = useAuth();
const isPrincipal = ['PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(user?.role);
const isStaff = ['TRAINER', 'HOD', 'REGISTRAR', 'FINANCE_OFFICER'].includes(user?.role);
const isStudent = user?.role === 'STUDENT';
```

### Conditional Rendering

```jsx
{isPrincipal && (
  <button onClick={adminAction}>Admin Action</button>
)}

{user?.role === 'STUDENT' ? (
  <StudentView />
) : (
  <StaffView />
)}
```

### Role-Specific Navigation

```jsx
const getNavItems = (role) => {
  const baseItems = [
    { icon: '⬡', label: 'Home', path: `/dashboard/${role.toLowerCase()}` }
  ];

  if (role === 'STUDENT') {
    return [
      ...baseItems,
      { icon: '📊', label: 'Results', path: '/dashboard/student/assessment' },
      { icon: '📅', label: 'Attendance', path: '/dashboard/student/attendance' }
    ];
  }

  // Add role-specific items...
};
```

## ✅ Best Practices

### ✅ Do's

- **Use the S object** for all styles
- **Handle loading and error states** in all async operations
- **Use role constants** instead of hardcoded role strings
- **Follow the navItems pattern** for dashboard navigation
- **Use the api client** for all HTTP requests
- **Implement proper error boundaries**
- **Use TypeScript** for new components (planned)

### ❌ Don'ts

- **Don't use external CSS files** - use inline styles only
- **Don't hardcode colors** - use ROLE_COLORS
- **Don't make API calls directly** - use the api client
- **Don't forget loading states** - always show feedback
- **Don't ignore errors** - handle all error cases
- **Don't use className** - use style objects only

### Code Organization

```jsx
// 1. Imports
import React, { useState, useEffect } from 'react';
import api from '../api';

// 2. Styles object
const S = {
  // ... styles
};

// 3. Constants
const STATUS_COLORS = { /* ... */ };

// 4. Component function
export default function MyComponent() {
  // 5. State hooks
  const [data, setData] = useState(null);

  // 6. Effect hooks
  useEffect(() => {
    loadData();
  }, []);

  // 7. Helper functions
  const loadData = async () => { /* ... */ };

  // 8. Render
  return (
    <div style={S.container}>
      {/* JSX */}
    </div>
  );
}
```

### Performance Tips

- **Memoize expensive calculations** with `useMemo`
- **Prevent unnecessary re-renders** with `useCallback`
- **Lazy load heavy components** with `React.lazy`
- **Use pagination** for large datasets
- **Implement virtual scrolling** for long lists

### Accessibility

- **Use semantic HTML** elements
- **Provide alt text** for images
- **Ensure keyboard navigation** works
- **Maintain sufficient color contrast**
- **Add ARIA labels** where needed

---

*Last updated: April 6, 2026*</content>
<parameter name="filePath">/home/grace/Desktop/projects/smartTvet/FRONTEND.md