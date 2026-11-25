import { ReactNode } from 'react';
import { useTheme } from '@mui/material/styles';
import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import { AppState, useSelector } from 'src/store/Store';

interface DashboardCardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  footer?: ReactNode;
  cardheading?: ReactNode;
  headtitle?: ReactNode;
  headsubtitle?: ReactNode;
  children?: ReactNode;
  middlecontent?: ReactNode;
}

const DashboardCard = ({
  title,
  subtitle,
  children,
  action,
  footer,
  cardheading,
  headtitle,
  headsubtitle,
  middlecontent,
}: DashboardCardProps) => {
  const customizer = useSelector((state: AppState) => state.customizer);
  const theme = useTheme();
  const borderColor = theme.palette.divider;

  return (
    <Card
      sx={{
        padding: 0,
        border: `1px solid ${borderColor}`,
      }}
      elevation={customizer.isCardShadow ? 9 : 0}
      variant={!customizer.isCardShadow ? 'outlined' : undefined}
    >
      {cardheading ? (
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h5">{headtitle}</Typography>
          {headsubtitle ? (
            <Typography variant="subtitle2" color="textSecondary" mt={0.5}>
              {headsubtitle}
            </Typography>
          ) : null}
        </CardContent>
      ) : (
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          {title ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              mb={3}
            >
              <Box>
                <Typography variant="h5" fontWeight={700}>
                  {title}
                </Typography>

                {subtitle ? (
                  <Typography variant="body2" color="textSecondary" mt={0.25}>
                    {subtitle}
                  </Typography>
                ) : null}
              </Box>
              {action}
            </Stack>
          ) : null}

          {children}
        </CardContent>
      )}

      {middlecontent}
      {footer}
    </Card>
  );
};

export default DashboardCard;
