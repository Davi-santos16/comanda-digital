import { Box, Button, Container, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

const Error = () => (
  <Box
    display="flex"
    flexDirection="column"
    height="100vh"
    textAlign="center"
    justifyContent="center"
  >
    <Container maxWidth="sm">
      <Typography
        align="center"
        sx={{
          fontSize: '4.5rem',
          fontWeight: 700,
          lineHeight: 1,
          color: 'primary.main',
          mb: 2,
        }}
      >
        404
      </Typography>
      <Typography align="center" variant="h3" mb={1.5}>
        Página não encontrada
      </Typography>
      <Typography align="center" variant="body1" color="text.secondary" mb={4}>
        A página que você está procurando não existe ou foi movida.
      </Typography>
      <Button
        color="primary"
        variant="contained"
        component={Link}
        to="/"
        disableElevation
      >
        Voltar para o Início
      </Button>
    </Container>
  </Box>
);

export default Error;
