import { FC, useEffect } from 'react';
import { styled, Container, Box, useTheme } from '@mui/material';
import { useSelector, AppState } from 'src/store/Store';
import { Outlet } from 'react-router-dom';
import { getStoredAuthUser } from 'src/utils/axios';
import { connectSocket, disconnectSocket } from 'src/utils/socket';
import Header from './vertical/header/Header';
import Sidebar from './vertical/sidebar/Sidebar';

const MainWrapper = styled('div')(() => ({
  display: 'flex',
  minHeight: '100vh',
  width: '100%',
}));

const PageWrapper = styled('div')(() => ({
  display: 'flex',
  flexGrow: 1,
  paddingBottom: '60px',
  flexDirection: 'column',
  zIndex: 1,
  width: '100%',
  backgroundColor: 'transparent',
}));

const FullLayout: FC = () => {
  const customizer = useSelector((state: AppState) => state.customizer);
  const theme = useTheme();
  const user = getStoredAuthUser();
  const isWaiter = user?.role === 'WAITER';

  useEffect(() => {
    const currentUser = getStoredAuthUser();
    if (currentUser?.companyId) {
      connectSocket();
    }

    return () => {
      disconnectSocket();
    };
  }, []);

  return (
    <MainWrapper className={customizer.activeMode === 'dark' ? 'darkbg mainwrapper' : 'mainwrapper'}>
      {!isWaiter ? <Sidebar /> : null}
      <PageWrapper
        className="page-wrapper"
        sx={{
          ...(isWaiter && {
            paddingBottom: '24px',
          }),
          ...(!isWaiter &&
            customizer.isCollapse && {
              [theme.breakpoints.up('lg')]: { ml: `${customizer.MiniSidebarWidth}px` },
            }),
        }}
      >
        <Header />
        <Container
          sx={{
            pt: isWaiter ? { xs: 1.5, sm: 2.5 } : '30px',
            px: isWaiter ? { xs: 1.5, sm: 2.5 } : undefined,
            maxWidth: isWaiter
              ? '1200px !important'
              : customizer.isLayout === 'boxed'
                ? 'lg'
                : '100%!important',
          }}
        >
          <Box sx={{ minHeight: isWaiter ? 'calc(100vh - 96px)' : 'calc(100vh - 170px)' }}>
            <Outlet />
          </Box>
        </Container>
      </PageWrapper>
    </MainWrapper>
  );
};

export default FullLayout;
