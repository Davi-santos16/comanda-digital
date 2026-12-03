import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import {
  IconFileSpreadsheet,
  IconFileStack,
  IconFileTypePdf,
  IconRefresh,
} from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import axiosServices from 'src/utils/axios';
import { downloadReportCsv } from './csvExporter';
import { downloadReportPdf } from './pdfExporter';
import { buildPreparedReportDocument } from './reportColumns';
import {
  CustomReportData,
  ExportReportPeriod,
  REPORT_TAB_INFO,
  ReportTabKey,
  SimpleReportFilters,
} from './reportExport.types';
import ReportsExportConfig from './ReportsExportConfig';
import ReportsPreview from './ReportsPreview';

const VALID_PERIODS: ReadonlyArray<ExportReportPeriod> = [
  'today',
  '7d',
  '30d',
  'month',
  'all',
  'custom',
];

function getInitialPeriod(paramValue: string | null): ExportReportPeriod {
  if (
    paramValue &&
    VALID_PERIODS.includes(paramValue as ExportReportPeriod)
  ) {
    return paramValue as ExportReportPeriod;
  }
  return '7d';
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getSevenDaysAgoIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return d.toISOString().slice(0, 10);
}

const ReportsPage = () => {
  const [searchParams] = useSearchParams();
  const initialPeriod = getInitialPeriod(searchParams.get('period'));

  const [filters, setFilters] = useState<SimpleReportFilters>(() => ({
    activeTab: 'FINANCIAL',
    period: initialPeriod,
    startDate: getSevenDaysAgoIsoDate(),
    endDate: getTodayIsoDate(),
    waiterId: 'ALL',
    tabType: 'ALL',
    commissionPercent: 10,
  }));

  const [reportData, setReportData] = useState<CustomReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await axiosServices.get<CustomReportData>(
        '/reports/export-data',
        {
          params: {
            period: filters.period,
            ...(filters.period === 'custom' && filters.startDate
              ? { startDate: filters.startDate }
              : {}),
            ...(filters.period === 'custom' && filters.endDate
              ? { endDate: filters.endDate }
              : {}),
            waiterId: filters.waiterId,
            tabType: filters.tabType,
            includeSalesList: true,
          },
        },
      );
      setReportData(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar os relatórios.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    filters.period,
    filters.startDate,
    filters.endDate,
    filters.waiterId,
    filters.tabType,
  ]);

  useEffect(() => {
    void fetchReportData();
  }, [fetchReportData]);

  const handleExportPdf = (scope: 'ACTIVE_TAB' | 'FULL') => {
    if (!reportData) return;
    setErrorMessage(null);
    try {
      const doc = buildPreparedReportDocument(reportData, filters, scope);
      downloadReportPdf(doc);
      setSuccessMessage(`PDF "${doc.filenameBase}.pdf" baixado com sucesso!`);
    } catch (err) {
      const exportErr = err as { message?: string };
      setErrorMessage(exportErr?.message || 'Erro ao gerar o arquivo PDF.');
    }
  };

  const handleExportCsv = () => {
    if (!reportData) return;
    setErrorMessage(null);
    try {
      const doc = buildPreparedReportDocument(
        reportData,
        filters,
        'ACTIVE_TAB',
      );
      downloadReportCsv(doc, {
        delimiter: ';',
        includeMetadata: true,
      });
      setSuccessMessage(
        `Planilha "${doc.filenameBase}.csv" baixada com sucesso!`,
      );
    } catch (err) {
      const exportErr = err as { message?: string };
      setErrorMessage(exportErr?.message || 'Erro ao gerar a planilha CSV.');
    }
  };

  const activeTabInfo = REPORT_TAB_INFO[filters.activeTab];

  return (
    <PageContainer
      title="Relatórios | Comanda Digital"
      description="Acompanhe vendas, comissões dos garçons, produtos mais vendidos e fechamentos de caixa"
    >
      <Box>
        {/* Cabeçalho limpo + Exportação em 1 clique */}
        <Card sx={{ mb: 2.5, p: { xs: 2, md: 2.5 } }} elevation={1}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography variant="h4" fontWeight={600}>
                  Relatórios
                </Typography>
                {reportData ? (
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={reportData.periodLabel}
                    sx={{ fontWeight: 700 }}
                  />
                ) : null}
              </Stack>
              <Typography variant="body2" color="textSecondary" mt={0.5}>
                {activeTabInfo.description}
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1}
              flexWrap="wrap"
              useFlexGap
              alignItems="center"
            >
              <Button
                variant="outlined"
                size="small"
                startIcon={<IconRefresh size={16} />}
                onClick={() => void fetchReportData()}
                disabled={loading}
                sx={{ minHeight: 38 }}
              >
                Atualizar
              </Button>

              <Button
                variant="outlined"
                color="success"
                size="small"
                startIcon={<IconFileSpreadsheet size={16} />}
                onClick={handleExportCsv}
                disabled={loading || !reportData}
                sx={{ minHeight: 38, fontWeight: 700 }}
              >
                Exportar Excel
              </Button>

              <Button
                variant="outlined"
                color="primary"
                size="small"
                startIcon={<IconFileStack size={16} />}
                onClick={() => handleExportPdf('FULL')}
                disabled={loading || !reportData}
                sx={{ minHeight: 38, fontWeight: 700 }}
              >
                PDF Completo
              </Button>

              <Button
                variant="contained"
                color="primary"
                size="small"
                startIcon={<IconFileTypePdf size={16} />}
                onClick={() => handleExportPdf('ACTIVE_TAB')}
                disabled={loading || !reportData}
                sx={{ minHeight: 38, fontWeight: 700 }}
              >
                Baixar PDF
              </Button>
            </Stack>
          </Stack>
        </Card>

        {errorMessage ? (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            onClose={() => setErrorMessage(null)}
          >
            {errorMessage}
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert
            severity="success"
            sx={{ mb: 2 }}
            onClose={() => setSuccessMessage(null)}
          >
            {successMessage}
          </Alert>
        ) : null}

        {loading && reportData ? (
          <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />
        ) : null}

        <Stack spacing={2.5}>
          <ReportsExportConfig
            filters={filters}
            availableWaiters={reportData?.availableFilters.waiters ?? []}
            onChange={setFilters}
          />

          {loading && !reportData ? (
            <Box display="flex" justifyContent="center" py={6}>
              <CircularProgress />
            </Box>
          ) : reportData ? (
            <ReportsPreview
              data={reportData}
              filters={filters}
              onChangeTab={(nextTab: ReportTabKey) =>
                setFilters((prev) => ({ ...prev, activeTab: nextTab }))
              }
              onChangeCommissionPercent={(nextRate: number) =>
                setFilters((prev) => ({
                  ...prev,
                  commissionPercent: nextRate,
                }))
              }
            />
          ) : null}
        </Stack>
      </Box>
    </PageContainer>
  );
};

export default ReportsPage;
