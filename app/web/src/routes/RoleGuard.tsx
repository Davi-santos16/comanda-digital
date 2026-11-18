import { ReactElement } from 'react';
import { Navigate } from 'react-router-dom';
import {
  getDefaultRouteByRole,
  getStoredAuthUser,
  UserRole,
} from 'src/utils/axios';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: ReactElement;
}

export const RoleGuard = ({ allowedRoles, children }: RoleGuardProps) => {
  const user = getStoredAuthUser();

  if (!user) {
    return <Navigate to="/auth/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  return children;
};

export const HomeRedirect = () => {
  const user = getStoredAuthUser();

  if (!user) {
    return <Navigate to="/auth/login" replace />;
  }

  return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
};

export const PublicOnlyGuard = ({ children }: { children: ReactElement }) => {
  const user = getStoredAuthUser();

  if (user) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  return children;
};
