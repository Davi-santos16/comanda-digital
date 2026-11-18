import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  FormGroup,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { loginType } from 'src/types/auth/auth';
import axiosServices, {
  AuthUser,
  clearAuthSession,
  COMPANY_SLUG_STORAGE_KEY,
  getDefaultRouteByRole,
  saveAuthSession,
} from 'src/utils/axios';
import CustomCheckbox from '../../../components/forms/theme-elements/CustomCheckbox';
import CustomFormLabel from '../../../components/forms/theme-elements/CustomFormLabel';
import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';

const AuthLogin = ({ title, subtitle, subtext }: loginType) => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'admin' | 'pin'>('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companySlug, setCompanySlug] = useState(
    () => localStorage.getItem(COMPANY_SLUG_STORAGE_KEY) || '',
  );
  const [pin, setPin] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    clearAuthSession();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const normalizedSlug = companySlug.trim().toLowerCase();
      const payload =
        mode === 'admin'
          ? { email: email.trim(), password }
          : { companySlug: normalizedSlug, pin: pin.trim() };

      const response = await axiosServices.post<{
        token: string;
        user: AuthUser;
      }>('/sessions', payload);

      if (mode === 'pin' && normalizedSlug) {
        localStorage.setItem(COMPANY_SLUG_STORAGE_KEY, normalizedSlug);
      }

      const { token, user } = response.data;
      saveAuthSession(token, user);

      navigate(getDefaultRouteByRole(user.role), { replace: true });
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Credenciais inválidas. Verifique e tente novamente.',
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

      <Tabs
        value={mode}
        onChange={(_e, newValue: 'admin' | 'pin') => {
          setMode(newValue);
          setErrorMessage(null);
        }}
        variant="fullWidth"
        sx={{ mb: 2 }}
      >
        <Tab value="admin" label="Gestão (E-mail)" />
        <Tab value="pin" label="Acesso Rápido (PIN)" />
      </Tabs>

      {errorMessage ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage}
        </Alert>
      ) : null}

      {mode === 'admin' ? (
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
      ) : (
        <Stack>
          <Box>
            <CustomFormLabel htmlFor="companySlug">
              Código da Empresa
            </CustomFormLabel>
            <CustomTextField
              id="companySlug"
              type="text"
              variant="outlined"
              fullWidth
              required
              placeholder="Ex: pizzaria-centro"
              value={companySlug}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setCompanySlug(
                  e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                )
              }
            />
          </Box>
          <Box>
            <CustomFormLabel htmlFor="pin">PIN de 4 dígitos</CustomFormLabel>
            <CustomTextField
              id="pin"
              type="password"
              inputProps={{ maxLength: 4 }}
              variant="outlined"
              fullWidth
              required
              placeholder="Ex: 1234"
              value={pin}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
          </Box>
        </Stack>
      )}

      <Stack
        justifyContent="space-between"
        direction="row"
        alignItems="center"
        my={2}
      >
        <FormGroup>
          <FormControlLabel
            control={<CustomCheckbox defaultChecked />}
            label="Lembrar acesso"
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
