import { Box, Drawer, Theme, useMediaQuery, useTheme } from '@mui/material';
import { AppState, useDispatch, useSelector } from 'src/store/Store';
import {
  hoverSidebar,
  toggleMobileSidebar,
} from 'src/store/customizer/CustomizerSlice';
import Scrollbar from 'src/components/custom-scroll/Scrollbar';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import Logo from '../../shared/logo/Logo';
import SidebarItems from './SidebarItems';
import { Profile } from './SidebarProfile/Profile';

const Sidebar = () => {
  const lgUp = useMediaQuery((theme: Theme) => theme.breakpoints.up('lg'));
  const customizer = useSelector((state: AppState) => state.customizer);
  const dispatch = useDispatch();
  const theme = useTheme();
  const isMiniSidebar = Boolean(
    customizer.isCollapse && !customizer.isSidebarHover,
  );
  const toggleWidth = isMiniSidebar
    ? customizer.MiniSidebarWidth
    : customizer.SidebarWidth;

  const onHoverEnter = () => {
    if (customizer.isCollapse) {
      dispatch(hoverSidebar(true));
    }
  };

  const onHoverLeave = () => {
    dispatch(hoverSidebar(false));
  };

  if (lgUp) {
    return (
      <Box
        sx={{
          width: toggleWidth,
          flexShrink: 0,
          ...(customizer.isCollapse && {
            position: 'absolute',
          }),
        }}
      >
        <Drawer
          anchor="left"
          open
          onMouseEnter={onHoverEnter}
          onMouseLeave={onHoverLeave}
          variant="permanent"
          PaperProps={{
            sx: {
              transition: theme.transitions.create('width', {
                duration: theme.transitions.duration.shortest,
              }),
              width: toggleWidth,
              boxSizing: 'border-box',
              backgroundColor: DESIGN_TOKENS.sidebar.bg,
              color: DESIGN_TOKENS.sidebar.text,
              borderRight: `1px solid ${DESIGN_TOKENS.sidebar.border}`,
              borderRadius: 0,
            },
          }}
        >
          <Box sx={{ height: '100%' }}>
            <Box
              px={isMiniSidebar ? 1 : 2.5}
              display="flex"
              alignItems="center"
              justifyContent={isMiniSidebar ? 'center' : 'flex-start'}
              sx={{
                minHeight: customizer.TopbarHeight,
                borderBottom: `1px solid ${DESIGN_TOKENS.sidebar.divider}`,
              }}
            >
              <Logo collapsed={isMiniSidebar} inverted />
            </Box>
            <Scrollbar sx={{ height: 'calc(100% - 190px)' }}>
              <SidebarItems />
            </Scrollbar>
            <Profile />
          </Box>
        </Drawer>
      </Box>
    );
  }

  return (
    <Drawer
      anchor="left"
      open={customizer.isMobileSidebar}
      onClose={() => dispatch(toggleMobileSidebar())}
      variant="temporary"
      PaperProps={{
        sx: {
          width: customizer.SidebarWidth,
          backgroundColor: DESIGN_TOKENS.sidebar.bg,
          color: DESIGN_TOKENS.sidebar.text,
          borderRight: `1px solid ${DESIGN_TOKENS.sidebar.border}`,
          borderRadius: 0,
          boxShadow: theme.shadows[8],
        },
      }}
    >
      <Box
        px={2.5}
        display="flex"
        alignItems="center"
        sx={{
          minHeight: customizer.TopbarHeight,
          borderBottom: `1px solid ${DESIGN_TOKENS.sidebar.divider}`,
        }}
      >
        <Logo inverted />
      </Box>
      <SidebarItems />
    </Drawer>
  );
};

export default Sidebar;
