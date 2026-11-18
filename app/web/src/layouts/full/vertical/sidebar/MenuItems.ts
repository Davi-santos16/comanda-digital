import { uniqueId } from 'lodash';
import {
  IconArmchair,
  IconCash,
  IconCategory,
  IconChefHat,
  IconClipboardList,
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
    subheader: 'Painel Admin',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Produtos',
    icon: IconToolsKitchen2,
    href: '/admin/produtos',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Categorias',
    icon: IconCategory,
    href: '/admin/categorias',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Mesas',
    icon: IconArmchair,
    href: '/admin/mesas',
    roles: ['ADMIN'],
  },
  {
    id: uniqueId(),
    title: 'Usuários da Loja',
    icon: IconUsers,
    href: '/admin/usuarios',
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
