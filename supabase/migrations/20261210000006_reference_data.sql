-- VERO LAB — dados de referência (categorias iniciais e configurações padrão)
-- Nenhum dado de experimento, voto ou estatística é criado aqui.

insert into public.categories (slug, name, sort_order) values
  ('games', 'Games', 10),
  ('desenvolvimento', 'Desenvolvimento', 20),
  ('negocios', 'Negócios', 30),
  ('monetizacao', 'Monetização', 40),
  ('marketing', 'Marketing', 50),
  ('automacao', 'Automação', 60),
  ('agentes-de-ia', 'Agentes de IA', 70),
  ('design', 'Design', 80),
  ('produtividade', 'Produtividade', 90),
  ('criacao-de-conteudo', 'Criação de conteúdo', 100),
  ('comparativos', 'Comparativos', 110),
  ('noticias-e-demonstracoes', 'Notícias e demonstrações', 120)
on conflict (slug) do nothing;

insert into public.platform_settings (key, value, is_public, description) values
  ('site.name', '"VERO LAB"', true, 'Nome da plataforma'),
  ('site.tagline', '"Nós testamos. Você decide."', true, 'Assinatura da marca'),
  ('site.description', '"Experimentos reais com inteligência artificial. Explore os resultados, acesse as evidências e participe das decisões."', true, 'Descrição e meta description padrão'),
  ('site.logo_url', 'null', true, 'URL do logo (opcional; vazio usa o logotipo tipográfico)'),
  ('site.og_image_url', 'null', true, 'Imagem padrão de compartilhamento (opcional)'),
  ('site.contact_email', 'null', true, 'E-mail público de contato'),
  ('site.social_links', '[]', true, 'Lista de redes sociais oficiais: [{"platform":"instagram","url":"https://..."}]'),
  ('home.sections', '{"featured": true, "recent": true, "prompts": true, "ranking": true}', true, 'Seções visíveis da página inicial'),
  ('polls.default_duration_days', '7', true, 'Duração padrão das votações em dias'),
  ('polls.default_results_visibility', '"after_close"', true, 'Divulgação padrão dos resultados'),
  ('admin.timezone', '"America/Recife"', true, 'Fuso horário administrativo'),
  ('pages.methodology_extra', '""', true, 'Texto adicional (Markdown) da página de metodologia'),
  ('pages.privacy_extra', '""', true, 'Texto adicional (Markdown) da política de privacidade'),
  ('pages.terms_extra', '""', true, 'Texto adicional (Markdown) dos termos de utilização'),
  ('pages.about', '""', true, 'Texto (Markdown) da página Sobre')
on conflict (key) do nothing;
