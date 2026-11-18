import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';
import { RoleGuard } from './RoleGuard';

/* ***Layouts**** */
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));

/* ****Pages***** */
const Home = Loadable(lazy(() => import('../views/dashboard/Home')));
const MasterCompanies = Loadable(
  lazy(() => import('../views/master/Companies')),
);
const AdminProducts = Loadable(lazy(() => import('../views/admin/Products')));
const AdminCategories = Loadable(
  lazy(() => import('../views/admin/Categories')),
);
const AdminTables = Loadable(lazy(() => import('../views/admin/Tables')));
const AdminUsers = Loadable(lazy(() => import('../views/admin/Users')));

/* ****Waiter Pages***** */
const WaiterTables = Loadable(
  lazy(() => import('../views/waiter/WaiterTables')),
);
const WaiterTabDetail = Loadable(
  lazy(() => import('../views/waiter/WaiterTabDetail')),
);
const WaiterAddItems = Loadable(
  lazy(() => import('../views/waiter/WaiterAddItems')),
);

/* ****Kitchen Pages***** */
const KitchenQueue = Loadable(
  lazy(() => import('../views/kitchen/KitchenQueue')),
);

/* ****Authentication***** */
const Login = Loadable(
  lazy(() => import('../views/authentication/auth1/Login')),
);
const Error = Loadable(lazy(() => import('../views/authentication/Error')));

const Router = [
  {
    path: '/',
    element: <BlankLayout />,
    children: [
      { path: '/', exact: true, element: <Navigate to="/auth/login" replace /> },
    ],
  },
  {
    path: '/',
    element: <FullLayout />,
    children: [
      {
        path: '/admin',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['MASTER']}>
            <Navigate to="/admin/empresas" replace />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/empresas',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['MASTER']}>
            <MasterCompanies />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <Navigate to="/empresa/produtos" replace />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/produtos',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminProducts />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/categorias',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminCategories />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/mesas',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminTables />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/usuarios',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminUsers />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER']}>
            <Navigate to="/garcom/mesas" replace />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom/mesas',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER']}>
            <WaiterTables />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom/comanda/:id',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER']}>
            <WaiterTabDetail />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom/comanda/:id/adicionar',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER']}>
            <WaiterAddItems />
          </RoleGuard>
        ),
      },
      {
        path: '/cozinha',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['KITCHEN']}>
            <KitchenQueue />
          </RoleGuard>
        ),
      },
      {
        path: '/caixa',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['CASHIER']}>
            <Home />
          </RoleGuard>
        ),
      },
      { path: '*', element: <Navigate to="/auth/404" /> },
    ],
  },
  {
    path: '/auth',
    element: <BlankLayout />,
    children: [
      { path: '404', element: <Error /> },
      { path: 'login', element: <Login /> },
      { path: '*', element: <Navigate to="/auth/404" /> },
    ],
  },
];

export default Router;
