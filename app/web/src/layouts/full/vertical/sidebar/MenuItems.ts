import { uniqueId } from 'lodash';
import {
  IconArmchair,
  IconCategory,
  IconHome,
  IconToolsKitchen2,
  IconUsers,
} from '@tabler/icons-react';

interface MenuitemsType {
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
}

const Menuitems: MenuitemsType[] = [
  {
    navlabel: true,
    subheader: 'Menu',
  },
  {
    id: uniqueId(),
    title: 'Início',
    icon: IconHome,
    href: '/',
  },
  {
    navlabel: true,
    subheader: 'Painel Admin',
  },
  {
    id: uniqueId(),
    title: 'Produtos',
    icon: IconToolsKitchen2,
    href: '/admin/produtos',
  },
  {
    id: uniqueId(),
    title: 'Categorias',
    icon: IconCategory,
    href: '/admin/categorias',
  },
  {
    id: uniqueId(),
    title: 'Mesas',
    icon: IconArmchair,
    href: '/admin/mesas',
  },
  {
    id: uniqueId(),
    title: 'Usuários da Loja',
    icon: IconUsers,
    href: '/admin/usuarios',
  },
];

export default Menuitems;
