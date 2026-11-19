import { FastifyReply, FastifyRequest } from 'fastify';
import { getDashboardReportQuerySchema } from './reports.schema';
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
}
