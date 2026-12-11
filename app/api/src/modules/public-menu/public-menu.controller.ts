import { FastifyReply, FastifyRequest } from 'fastify';
import {
  publicMenuSlugParamSchema,
  publicMenuTableParamSchema,
  publicTableCheckinBodySchema,
  publicTableTabQuerySchema,
} from './public-menu.schema';
import { PublicMenuService } from './public-menu.service';

export class PublicMenuController {
  constructor(private readonly publicMenuService = new PublicMenuService()) {}

  getMenu = async (request: FastifyRequest, reply: FastifyReply) => {
    const { slug } = publicMenuSlugParamSchema.parse(request.params);
    const menu = await this.publicMenuService.getMenuBySlug(slug);

    reply.header(
      'Cache-Control',
      'public, max-age=30, stale-while-revalidate=60',
    );
    return reply.send(menu);
  };

  checkinTable = async (request: FastifyRequest, reply: FastifyReply) => {
    const { slug, qrToken } = publicMenuTableParamSchema.parse(request.params);
    const body = publicTableCheckinBodySchema.parse(request.body ?? {});
    const result = await this.publicMenuService.checkinTableByQrToken(
      slug,
      qrToken,
      body,
    );

    reply.header('Cache-Control', 'no-store');
    return reply.send(result);
  };

  getSessionTab = async (request: FastifyRequest, reply: FastifyReply) => {
    const { slug } = publicMenuSlugParamSchema.parse(request.params);
    const rawHeader = request.headers['x-table-session'];
    const sessionToken = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const result = await this.publicMenuService.getTableTabBySession(
      slug,
      sessionToken,
    );

    reply.header('Cache-Control', 'no-store');
    return reply.send(result);
  };

  getTableTab = async (request: FastifyRequest, reply: FastifyReply) => {
    const { slug, qrToken } = publicMenuTableParamSchema.parse(request.params);
    const query = publicTableTabQuerySchema.parse(request.query);
    const result = await this.publicMenuService.getTableTabByQrToken(
      slug,
      qrToken,
      query,
    );

    reply.header('Cache-Control', 'no-store');
    return reply.send(result);
  };
}
