from rest_framework import permissions

class MustChangePasswordPermission(permissions.BasePermission):
    """
    Blocks all access if the user has the must_change_password flag set,
    except for the change-password endpoint itself.
    """
    def has_permission(self, request, view):
        # 1. If not logged in, let normal permissions handle it
        if not request.user or not request.user.is_authenticated:
            return True
            
        # 2. If they don't need to change password, let them through
        if not getattr(request.user, 'must_change_password', False):
            return True

        # 3. If they DO need to change it, check if they are currently 
        # hitting the change-password view or the logout view.
        allowed_view_names = ['change_password', 'logout', 'token_refresh']
        if getattr(view, 'action', None) in allowed_view_names:
            return True
            
        # 4. Block everything else
        return False
