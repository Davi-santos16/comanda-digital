import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';

/* ***Layouts**** */
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));

/* ****Pages***** */
const Home = Loadable(lazy(() => import('../views/dashboard/Home')));
const AdminProducts = Loadable(lazy(() => import('../views/admin/Products')));
const AdminCategories = Loadable(
  lazy(() => import('../views/admin/Categories')),
);
const AdminTables = Loadable(lazy(() => import('../views/admin/Tables')));
const AdminUsers = Loadable(lazy(() => import('../views/admin/Users')));

/* ****Authentication***** */
const Login = Loadable(
  lazy(() => import('../views/authentication/auth1/Login')),
);
const Error = Loadable(lazy(() => import('../views/authentication/Error')));

const Router = [
  {
    path: '/',
    element: <FullLayout />,
    children: [
      { path: '/', exact: true, element: <Home /> },
      { path: '/admin/produtos', exact: true, element: <AdminProducts /> },
      { path: '/admin/categorias', exact: true, element: <AdminCategories /> },
      { path: '/admin/mesas', exact: true, element: <AdminTables /> },
      { path: '/admin/usuarios', exact: true, element: <AdminUsers /> },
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
