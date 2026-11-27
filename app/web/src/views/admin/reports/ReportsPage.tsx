import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import {
  IconFileSpreadsheet,
  IconFileTypePdf,
  IconRefresh,
} from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import axiosServices from 'src/utils/axios';
import { downloadReportCsv } from './csvExporter';
import { downloadReportPdf } from './pdfExporter';
import {
  buildPreparedReportDocument,
  CATEGORIES_COLUMNS,
  getDefaultSelectedColumnIds,
  PAYMENTS_COLUMNS,
  PRODUCTS_COLUMNS,
  SALES_COLUMNS,
  WAITERS_COLUMNS,
} from './reportColumns';
import {
  CustomReportData,
  ExportReportPeriod,
  ReportBuilderConfig,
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

  const [config, setConfig] = useState<ReportBuilderConfig>(() => ({
    preset: 'WAITERS',
    period: initialPeriod,
    startDate: getSevenDaysAgoIsoDate(),
    endDate: getTodayIsoDate(),
    waiterId: 'ALL',
    tabType: 'ALL',
    paymentMethod: 'ALL',
    categoryId: 'ALL',
    customCommissionPercent: 10,
    customTitle: '',
    customNotes: '',
    pdfOrientation: 'landscape',
    includeCompanyHeader: true,
    includeSummaryCards: true,
    includeTotalsRow: true,
    csvDelimiter: ';',
    csvNumberFormat: 'pt-BR',
    csvIncludeMetadata: true,
    enabledSections: {
      summary: true,
      waiters: true,
      payments: true,
      products: true,
      categories: true,
      daily: false,
      sales: false,
    },
    selectedColumns: {
      waiters: getDefaultSelectedColumnIds(WAITERS_COLUMNS),
      sales: getDefaultSelectedColumnIds(SALES_COLUMNS),
      products: getDefaultSelectedColumnIds(PRODUCTS_COLUMNS),
      categories: getDefaultSelectedColumnIds(CATEGORIES_COLUMNS),
      payments: getDefaultSelectedColumnIds(PAYMENTS_COLUMNS),
    },
  }));

  const [reportData, setReportData] = useState<CustomReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const needsSalesList =
    config.preset === 'SALES' ||
    (config.preset === 'MANAGERIAL' && config.enabledSections.sales) ||
    (config.preset === 'WAITERS' &&
      config.enabledSections.sales &&
      config.waiterId !== 'ALL');

  const fetchExportData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await axiosServices.get<CustomReportData>(
        '/reports/export-data',
        {
          params: {
            period: config.period,
            ...(config.period === 'custom' && config.startDate
              ? { startDate: config.startDate }
              : {}),
            ...(config.period === 'custom' && config.endDate
              ? { endDate: config.endDate }
              : {}),
            waiterId: config.waiterId,
            tabType: config.tabType,
            paymentMethod: config.paymentMethod,
            categoryId: config.categoryId,
            includeSalesList: needsSalesList,
          },
        },
      );
      setReportData(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Não foi possível carregar os dados para geração do relatório.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    config.period,
    config.startDate,
    config.endDate,
    config.waiterId,
    config.tabType,
    config.paymentMethod,
    config.categoryId,
    needsSalesList,
  ]);

  useEffect(() => {
    void fetchExportData();
  }, [fetchExportData]);

  const preparedDoc = useMemo(() => {
    if (!reportData) return null;
    return buildPreparedReportDocument(reportData, config);
  }, [reportData, config]);

  const handleExportPdf = () => {
    if (!preparedDoc) return;
    if (preparedDoc.sections.length === 0) {
      setErrorMessage(
        'Selecione pelo menos uma seção para exportar o arquivo PDF.',
      );
      return;
    }
    try {
      downloadReportPdf(preparedDoc);
      setSuccessMessage(
        `Arquivo PDF "${preparedDoc.filenameBase}.pdf" gerado com sucesso!`,
      );
    } catch (err) {
      const exportErr = err as { message?: string };
      setErrorMessage(
        exportErr?.message || 'Erro ao gerar o arquivo PDF.',
      );
    }
  };

  const handleExportCsv = () => {
    if (!preparedDoc) return;
    if (preparedDoc.sections.length === 0) {
      setErrorMessage(
        'Selecione pelo menos uma seção para exportar o arquivo CSV.',
      );
      return;
    }
    try {
      downloadReportCsv(preparedDoc, {
        delimiter: config.csvDelimiter,
        includeMetadata: config.csvIncludeMetadata,
      });
      setSuccessMessage(
        `Arquivo CSV "${preparedDoc.filenameBase}.csv" gerado com sucesso!`,
      );
    } catch (err) {
      const exportErr = err as { message?: string };
      setErrorMessage(
        exportErr?.message || 'Erro ao gerar o arquivo CSV.',
      );
    }
  };

  return (
    <PageContainer
      title="Relatórios e Exportação | Comanda Digital"
      description="Gere relatórios personalizados em PDF e CSV sobre vendas dos garçons, comandas, produtos e faturamento"
    >
      <Box>
        {/* Cabeçalho e botões de exportação */}
        <Card sx={{ mb: 3, p: { xs: 2, md: 3 } }} elevation={9}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h4" fontWeight={700}>
                Central de Relatórios & Exportação
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Configure relatórios de vendas dos garçons, comissões, produtos
                e fechamento financeiro e baixe em PDF ou CSV
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1.25}
              flexWrap="wrap"
              useFlexGap
              alignItems="center"
            >
              <Button
                variant="outlined"
                size="medium"
                startIcon={<IconRefresh size={18} />}
                onClick={() => void fetchExportData()}
                disabled={loading}
              >
                Atualizar
              </Button>

              <Button
                variant="outlined"
                color="success"
                size="medium"
                startIcon={<IconFileSpreadsheet size={18} />}
                onClick={handleExportCsv}
                disabled={loading || !preparedDoc}
              >
                Baixar CSV (Excel)
              </Button>

              <Button
                variant="contained"
                color="primary"
                size="medium"
                startIcon={<IconFileTypePdf size={18} />}
                onClick={handleExportPdf}
                disabled={loading || !preparedDoc}
              >
                Baixar PDF
              </Button>
            </Stack>
          </Stack>
        </Card>

        {errorMessage ? (
          <Alert
            severity="error"
            sx={{ mb: 2.5 }}
            onClose={() => setErrorMessage(null)}
          >
            {errorMessage}
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert
            severity="success"
            sx={{ mb: 2.5 }}
            onClose={() => setSuccessMessage(null)}
          >
            {successMessage}
          </Alert>
        ) : null}

        {loading && reportData ? (
          <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />
        ) : null}

        <Stack spacing={3}>
          <ReportsExportConfig
            config={config}
            availableWaiters={reportData?.availableFilters.waiters ?? []}
            availableCategories={reportData?.availableFilters.categories ?? []}
            onChange={setConfig}
          />

          {loading && !reportData ? (
            <Box display="flex" justifyContent="center" py={6}>
              <CircularProgress />
            </Box>
          ) : preparedDoc ? (
            <ReportsPreview doc={preparedDoc} />
          ) : null}
        </Stack>
      </Box>
    </PageContainer>
  );
};

export default ReportsPage;
