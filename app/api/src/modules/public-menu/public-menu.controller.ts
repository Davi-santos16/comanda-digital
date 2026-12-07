import { FastifyReply, FastifyRequest } from 'fastify';
import {
  publicMenuSlugParamSchema,
  publicMenuTableParamSchema,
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
