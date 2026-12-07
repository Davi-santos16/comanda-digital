import { uniqueId } from 'lodash';
import {
  IconArmchair,
  IconBuildingStore,
  IconCash,
  IconCategory,
  IconChartBar,
  IconChefHat,
  IconClipboardList,
  IconDeviceDesktop,
  IconFileAnalytics,
  IconQrcode,
  IconToolsKitchen2,
  IconUsers,
} from '@tabler/icons-react';
import { UserRole } from 'src/utils/axios';

export interface MenuitemsType {
  [x: string]: unknown;
  id?: string;
  navlabel?: boolean;
  subheader?: string;
  title?: string;
  subtitle?: string;
  icon?: unknown;
  href?: string;
  children?: MenuitemsType[];
  chip?: string;
  chipColor?: string;
  variant?: string;
  external?: boolean;
  roles?: UserRole[];
}

const Menuitems: MenuitemsType[] = [
  {
    navlabel: true,
    subheader: 'Admin Master',
    roles: ['MASTER'],
  },
  {
    id: uniqueId(),
    title: 'Empresas',
    icon: IconBuildingStore,
    href: '/admin/empresas',
    roles: ['MASTER'],
  },
  {
    navlabel: true,
    subheader: 'Gestão da Empresa',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Dashboard',
    icon: IconChartBar,
    href: '/empresa/dashboard',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Relatórios',
    subtitle: 'PDF & CSV',
    icon: IconFileAnalytics,
    href: '/empresa/relatorios',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Cardápio Digital',
    subtitle: 'Logo & QR Codes',
    icon: IconQrcode,
    href: '/empresa/cardapio',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Produtos',
    icon: IconToolsKitchen2,
    href: '/empresa/produtos',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Categorias',
    icon: IconCategory,
    href: '/empresa/categorias',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Mesas',
    icon: IconArmchair,
    href: '/empresa/mesas',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Usuários da Loja',
    icon: IconUsers,
    href: '/empresa/usuarios',
    roles: ['ADMIN'],
  },
  {
    navlabel: true,
    subheader: 'Operação da Loja',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Central Operacional',
    subtitle: 'Tela Única',
    icon: IconDeviceDesktop,
    href: '/empresa/operacao',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Mapa de Mesas',
    icon: IconClipboardList,
    href: '/garcom/mesas',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Fila da Cozinha',
    icon: IconChefHat,
    href: '/cozinha',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Frente de Caixa',
    icon: IconCash,
    href: '/caixa',
    roles: ['ADMIN'],
  },
  {
    navlabel: true,
    subheader: 'Atendimento',
    roles: ['WAITER'],
  },
  {
    id: uniqueId(),
    title: 'Mapa de Mesas',
    icon: IconClipboardList,
    href: '/garcom/mesas',
    roles: ['WAITER'],
  },
  {
    navlabel: true,
    subheader: 'Produção',
    roles: ['KITCHEN'],
  },
  {
    id: uniqueId(),
    title: 'Fila da Cozinha',
    icon: IconChefHat,
    href: '/cozinha',
    roles: ['KITCHEN'],
  },
  {
    navlabel: true,
    subheader: 'Financeiro',
    roles: ['CASHIER'],
  },
  {
    id: uniqueId(),
    title: 'Frente de Caixa',
    icon: IconCash,
    href: '/caixa',
    roles: ['CASHIER'],
  },
];

export default Menuitems;
