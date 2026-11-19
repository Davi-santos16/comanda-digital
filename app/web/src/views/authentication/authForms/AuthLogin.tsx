import { FormEvent, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  FormGroup,
  Stack,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { loginType } from 'src/types/auth/auth';
import axiosServices, {
  AuthUser,
  getDefaultRouteByRole,
  saveAuthSession,
} from 'src/utils/axios';
import CustomCheckbox from '../../../components/forms/theme-elements/CustomCheckbox';
import CustomFormLabel from '../../../components/forms/theme-elements/CustomFormLabel';
import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';

const AuthLogin = ({ title, subtitle, subtext }: loginType) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const response = await axiosServices.post<{
        token: string;
        user: AuthUser;
      }>('/sessions', {
        email: email.trim(),
        password,
      });

      const { token, user } = response.data;
      saveAuthSession(token, user);

      navigate(getDefaultRouteByRole(user.role), { replace: true });
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'E-mail ou senha inválidos. Verifique e tente novamente.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {title ? (
        <Typography fontWeight="700" variant="h3" mb={1} textAlign="center">
          {title}
        </Typography>
      ) : null}

      {subtext}

      {errorMessage ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage}
        </Alert>
      ) : null}

      <Stack>
        <Box>
          <CustomFormLabel htmlFor="email">E-mail</CustomFormLabel>
          <CustomTextField
            id="email"
            type="email"
            variant="outlined"
            fullWidth
            required
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setEmail(e.target.value)
            }
          />
        </Box>
        <Box>
          <CustomFormLabel htmlFor="password">Senha</CustomFormLabel>
          <CustomTextField
            id="password"
            type="password"
            variant="outlined"
            fullWidth
            required
            value={password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setPassword(e.target.value)
            }
          />
        </Box>
      </Stack>

      <Stack
        justifyContent="space-between"
        direction="row"
        alignItems="center"
        my={2}
      >
        <FormGroup>
          <FormControlLabel
            control={<CustomCheckbox defaultChecked />}
            label="Manter conectado"
          />
        </FormGroup>
      </Stack>

      <Box>
        <Button
          color="primary"
          variant="contained"
          size="large"
          fullWidth
          type="submit"
          disabled={loading}
        >
          {loading ? 'Entrando...' : 'Entrar'}
        </Button>
      </Box>
      {subtitle}
    </form>
  );
};

export default AuthLogin;
