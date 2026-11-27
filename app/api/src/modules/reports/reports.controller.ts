import { FastifyReply, FastifyRequest } from 'fastify';
import {
  getCustomReportQuerySchema,
  getDashboardReportQuerySchema,
  getSalesHistoryQuerySchema,
} from './reports.schema';
import { ReportsService } from './reports.service';

export class ReportsController {
  constructor(private readonly reportsService = new ReportsService()) {}

  getDashboard = async (request: FastifyRequest, reply: FastifyReply) => {
    const { period } = getDashboardReportQuerySchema.parse(request.query);
    const report = await this.reportsService.getDashboardReport(
      request.user.companyId,
      period,
    );

    return reply.send(report);
  };

  getSalesHistory = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = getSalesHistoryQuerySchema.parse(request.query);
    const sales = await this.reportsService.getSalesHistory(
      request.user.companyId,
      query,
    );

    return reply.send(sales);
  };

  getCustomReport = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = getCustomReportQuerySchema.parse(request.query);
    const report = await this.reportsService.getCustomReportData(
      request.user.companyId,
      query,
    );

    return reply.send(report);
  };
}
