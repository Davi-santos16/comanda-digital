import { Divider, ListSubheader, styled } from '@mui/material';
import { IconDots } from '@tabler/icons-react';
import { DESIGN_TOKENS } from 'src/theme/tokens';

type NavGroupItem = {
  navlabel?: boolean;
  subheader?: string;
};

interface ItemType {
  item: NavGroupItem;
  hideMenu: string | boolean;
  isFirst?: boolean;
}

const ListSubheaderStyle = styled(ListSubheader)(({ theme }) => ({
  ...theme.typography.overline,
  fontWeight: 600,
  fontSize: '0.6875rem',
  letterSpacing: '0.07em',
  lineHeight: '22px',
  color: DESIGN_TOKENS.sidebar.textMuted,
  backgroundColor: 'transparent',
  padding: '4px 12px',
  marginBottom: theme.spacing(0.5),
  userSelect: 'none',
}));

const NavGroup = ({ item, hideMenu, isFirst = false }: ItemType) => {
  const isHideMenu = Boolean(hideMenu);

  return (
    <>
      {!isFirst ? (
        <Divider
          component="li"
          sx={{
            my: 1.5,
            mx: isHideMenu ? 0.5 : 1,
            borderColor: DESIGN_TOKENS.sidebar.divider,
          }}
        />
      ) : null}
      <ListSubheaderStyle
        disableSticky
        sx={{
          mt: isFirst ? 1 : 0.5,
          display: isHideMenu ? 'flex' : 'block',
          justifyContent: isHideMenu ? 'center' : 'flex-start',
        }}
      >
        {isHideMenu ? <IconDots size="14" /> : item?.subheader}
      </ListSubheaderStyle>
    </>
  );
};

export default NavGroup;
