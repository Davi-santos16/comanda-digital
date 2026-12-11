import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';
import { HomeRedirect, PublicOnlyGuard, RoleGuard } from './RoleGuard';

/* ***Layouts**** */
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));

/* ****Pages***** */
const CashierDashboard = Loadable(
  lazy(() => import('../views/cashier/CashierDashboard')),
);
const MasterCompanies = Loadable(
  lazy(() => import('../views/master/Companies')),
);
const AdminDashboard = Loadable(
  lazy(() => import('../views/admin/Dashboard')),
);
const AdminReports = Loadable(
  lazy(() => import('../views/admin/reports/ReportsPage')),
);
const AdminProducts = Loadable(lazy(() => import('../views/admin/Products')));
const AdminCategories = Loadable(
  lazy(() => import('../views/admin/Categories')),
);
const AdminTables = Loadable(lazy(() => import('../views/admin/Tables')));
const AdminUsers = Loadable(lazy(() => import('../views/admin/Users')));
const AdminOperationHub = Loadable(
  lazy(() => import('../views/admin/OperationHub')),
);
const AdminDigitalMenu = Loadable(
  lazy(() => import('../views/admin/DigitalMenuSettings')),
);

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

/* ****Public Digital Menu***** */
const PublicMenu = Loadable(
  lazy(() => import('../views/public/PublicMenu')),
);

const Router = [
  {
    path: '/',
    element: <BlankLayout />,
    children: [
      { path: '/', exact: true, element: <HomeRedirect /> },
      { path: '/cardapio/:slug', exact: true, element: <PublicMenu /> },
      {
        path: '/cardapio/:slug/minha-conta',
        exact: true,
        element: <PublicMenu />,
      },
      {
        path: '/cardapio/:slug/m/:qrToken',
        exact: true,
        element: <PublicMenu />,
      },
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
            <Navigate to="/empresa/dashboard" replace />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/dashboard',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminDashboard />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/relatorios',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminReports />
          </RoleGuard>
        ),
      },
      {
        path: '/empresa/cardapio',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminDigitalMenu />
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
        path: '/empresa/operacao',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminOperationHub />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER', 'ADMIN']}>
            <Navigate to="/garcom/mesas" replace />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom/mesas',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER', 'ADMIN']}>
            <WaiterTables />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom/comanda/:id',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER', 'ADMIN']}>
            <WaiterTabDetail />
          </RoleGuard>
        ),
      },
      {
        path: '/garcom/comanda/:id/adicionar',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['WAITER', 'ADMIN', 'CASHIER']}>
            <WaiterAddItems />
          </RoleGuard>
        ),
      },
      {
        path: '/cozinha',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['KITCHEN', 'ADMIN']}>
            <KitchenQueue />
          </RoleGuard>
        ),
      },
      {
        path: '/caixa',
        exact: true,
        element: (
          <RoleGuard allowedRoles={['CASHIER', 'ADMIN']}>
            <CashierDashboard />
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
      {
        path: 'login',
        element: (
          <PublicOnlyGuard>
            <Login />
          </PublicOnlyGuard>
        ),
      },
      { path: '*', element: <Navigate to="/auth/404" /> },
    ],
  },
];

export default Router;
