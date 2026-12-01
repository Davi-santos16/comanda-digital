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
import { IconKey, IconMail } from '@tabler/icons-react';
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

type LoginMode = 'EMAIL' | 'PIN';

const LAST_COMPANY_SLUG_KEY = 'comanda_digital_company_slug';

const AuthLogin = ({ title, subtitle, subtext }: loginType) => {
  const navigate = useNavigate();
  const [loginMode, setLoginMode] = useState<LoginMode>('EMAIL');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companySlug, setCompanySlug] = useState('');
  const [pin, setPin] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const slugFromUrl = params.get('empresa')?.trim().toLowerCase();
    const savedSlug = window.localStorage.getItem(LAST_COMPANY_SLUG_KEY);

    if (slugFromUrl) {
      setCompanySlug(slugFromUrl);
      setLoginMode('PIN');
    } else if (savedSlug) {
      setCompanySlug(savedSlug);
    }
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (loginMode === 'PIN') {
      const normalizedSlug = companySlug.trim().toLowerCase();
      const normalizedPin = pin.trim();

      if (!normalizedSlug || normalizedPin.length !== 4) {
        setErrorMessage(
          'Informe o código da empresa e o PIN numérico de 4 dígitos.',
        );
        return;
      }
    }

    setLoading(true);

    try {
      const payload =
        loginMode === 'PIN'
          ? {
              companySlug: companySlug.trim().toLowerCase(),
              pin: pin.trim(),
            }
          : {
              email: email.trim(),
              password,
            };

      const response = await axiosServices.post<{
        token: string;
        user: AuthUser;
      }>('/sessions', payload);

      const { token, user } = response.data;
      if (loginMode === 'PIN' && typeof window !== 'undefined') {
        window.localStorage.setItem(
          LAST_COMPANY_SLUG_KEY,
          companySlug.trim().toLowerCase(),
        );
      }

      saveAuthSession(token, user);

      navigate(getDefaultRouteByRole(user.role), { replace: true });
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          (loginMode === 'PIN'
            ? 'Código da empresa ou PIN inválidos. Verifique e tente novamente.'
            : 'E-mail ou senha inválidos. Verifique e tente novamente.'),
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
        value={loginMode}
        onChange={(_e, nextMode: LoginMode) => {
          setErrorMessage(null);
          setLoginMode(nextMode);
        }}
        variant="fullWidth"
        sx={{
          mb: 2,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Tab
          value="EMAIL"
          icon={<IconMail size={18} />}
          iconPosition="start"
          label="E-mail e Senha"
          sx={{ minHeight: 44, fontWeight: 700 }}
        />
        <Tab
          value="PIN"
          icon={<IconKey size={18} />}
          iconPosition="start"
          label="Acesso PIN (Equipe)"
          sx={{ minHeight: 44, fontWeight: 700 }}
        />
      </Tabs>

      {errorMessage ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage}
        </Alert>
      ) : null}

      {loginMode === 'EMAIL' ? (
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
              placeholder="Ex: pizzaria-do-joao"
              fullWidth
              required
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
              variant="outlined"
              placeholder="••••"
              fullWidth
              required
              value={pin}
              inputProps={{
                maxLength: 4,
                inputMode: 'numeric',
                pattern: '[0-9]*',
                style: {
                  letterSpacing: '0.35em',
                  fontWeight: 700,
                  textAlign: 'center',
                },
              }}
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
          {loading
            ? 'Entrando...'
            : loginMode === 'PIN'
              ? 'Entrar com PIN'
              : 'Entrar'}
        </Button>
      </Box>
      {subtitle}
    </form>
  );
};

export default AuthLogin;
