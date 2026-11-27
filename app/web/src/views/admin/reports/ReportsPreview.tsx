import {
  Alert,
  Box,
  Chip,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import {
  ExportTableSection,
  PreparedReportDocument,
} from './reportExport.types';

interface SectionTablePreviewProps {
  section: ExportTableSection;
  includeTotalsRow: boolean;
}

const SectionTablePreview = ({
  section,
  includeTotalsRow,
}: SectionTablePreviewProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(section.rows, {
    initialRowsPerPage: 10,
    resetDeps: [section.key, section.rows.length],
  });

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        mb={1.5}
      >
        <Box>
          <Typography variant="h6" fontWeight={700}>
            {section.title}
          </Typography>
          {section.subtitle ? (
            <Typography variant="caption" color="textSecondary">
              {section.subtitle}
            </Typography>
          ) : null}
        </Box>
        <Chip
          size="small"
          color="primary"
          variant="outlined"
          label={`${section.rows.length} ${section.rows.length === 1 ? 'linha' : 'linhas'} • ${section.headers.length} ${section.headers.length === 1 ? 'coluna' : 'colunas'}`}
        />
      </Stack>

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {section.headers.map((header) => (
                <TableCell key={header.id} align={header.align}>
                  {header.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedItems.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={Math.max(1, section.headers.length)}
                  align="center"
                >
                  <Typography color="textSecondary" py={2}>
                    Nenhum registro encontrado para os filtros selecionados.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              <>
                {paginatedItems.map((row, rowIndex) => (
                  <TableRow key={`${section.key}-row-${page}-${rowIndex}`} hover>
                    {row.map((cell, colIndex) => {
                      const align =
                        section.headers[colIndex]?.align ?? 'left';
                      return (
                        <TableCell
                          key={`${section.key}-cell-${colIndex}`}
                          align={align}
                        >
                          <Typography
                            variant="body2"
                            fontWeight={
                              colIndex === 0 || align === 'right' ? 700 : 400
                            }
                          >
                            {cell}
                          </Typography>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}

                {includeTotalsRow && section.totalsRow ? (
                  <TableRow
                    sx={{
                      backgroundColor: alpha(
                        theme.palette.primary.main,
                        isDark ? 0.16 : 0.08,
                      ),
                    }}
                  >
                    {section.totalsRow.map((totalCell, colIndex) => {
                      const align =
                        section.headers[colIndex]?.align ?? 'left';
                      return (
                        <TableCell
                          key={`${section.key}-total-${colIndex}`}
                          align={align}
                        >
                          <Typography
                            variant="subtitle2"
                            fontWeight={800}
                            color="primary.main"
                          >
                            {totalCell}
                          </Typography>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ) : null}
              </>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {section.rows.length > 5 ? (
        <TablePagination
          component="div"
          count={section.rows.length}
          page={page}
          onPageChange={handleChangePage}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={[5, 10, 25, 50]}
          labelRowsPerPage="Linhas na prévia:"
        />
      ) : null}
    </Paper>
  );
};

interface ReportsPreviewProps {
  doc: PreparedReportDocument;
}

export const ReportsPreview = ({ doc }: ReportsPreviewProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <DashboardCard
      title="4. Pré-visualização do Relatório"
      subtitle="Confira abaixo exatamente como os indicadores, seções e colunas selecionadas sairão no arquivo PDF ou CSV"
    >
      <Stack spacing={2.5}>
        {/* Cabeçalho do documento */}
        {doc.includeCompanyHeader ? (
          <Paper
            variant="outlined"
            sx={{
              p: 2.5,
              borderRadius: `${DESIGN_TOKENS.radius.card}px`,
              borderLeft: `6px solid ${theme.palette.primary.main}`,
              backgroundColor: alpha(
                theme.palette.primary.main,
                isDark ? 0.08 : 0.03,
              ),
            }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', md: 'center' }}
              spacing={1.5}
            >
              <Box>
                <Typography
                  variant="overline"
                  color="primary.main"
                  fontWeight={800}
                  sx={{ letterSpacing: '0.08em', display: 'block' }}
                >
                  {doc.companyName}
                </Typography>
                <Typography variant="h4" fontWeight={800}>
                  {doc.title}
                </Typography>
                <Typography variant="body2" color="textSecondary" mt={0.5}>
                  <strong>Período:</strong> {doc.periodLabel} •{' '}
                  {doc.appliedFiltersLabel}
                </Typography>
                {doc.notes ? (
                  <Typography
                    variant="caption"
                    color="primary.main"
                    fontWeight={700}
                    sx={{ display: 'block', mt: 0.75 }}
                  >
                    Observação: {doc.notes}
                  </Typography>
                ) : null}
              </Box>

              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
              >
                <Chip
                  size="small"
                  label={
                    doc.orientation === 'landscape'
                      ? 'PDF A4 Paisagem'
                      : 'PDF A4 Retrato'
                  }
                  color="secondary"
                  variant="outlined"
                />
                <Chip
                  size="small"
                  label={`Emitido em ${doc.generatedAtLabel}`}
                  variant="outlined"
                />
              </Stack>
            </Stack>
          </Paper>
        ) : null}

        {/* Cartões de Resumo */}
        {doc.includeSummaryCards && doc.summaryMetrics.length > 0 ? (
          <Grid container spacing={1.5}>
            {doc.summaryMetrics.map((metric) => (
              <Grid item xs={6} sm={4} md={2} key={metric.label}>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    height: '100%',
                    borderTop: `3px solid ${theme.palette.primary.main}`,
                  }}
                >
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    fontWeight={700}
                    sx={{ display: 'block', textTransform: 'uppercase' }}
                  >
                    {metric.label}
                  </Typography>
                  <Typography variant="h6" fontWeight={800} mt={0.5}>
                    {metric.value}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>
        ) : null}

        {/* Seções de Tabela */}
        {doc.sections.length === 0 ? (
          <Alert severity="warning">
            Selecione pelo menos uma seção para incluir no relatório.
          </Alert>
        ) : (
          doc.sections.map((section) => (
            <SectionTablePreview
              key={section.key}
              section={section}
              includeTotalsRow={doc.includeTotalsRow}
            />
          ))
        )}
      </Stack>
    </DashboardCard>
  );
};

export default ReportsPreview;
