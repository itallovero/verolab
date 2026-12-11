// Textos institucionais base. Complementos editáveis ficam em platform_settings (pages.*).
// Revisão jurídica pendente: estes textos NÃO declaram conformidade legal definitiva.

export const METHODOLOGY_MD = `
## Princípios

O VERO LAB realiza experimentos com inteligência artificial, publica as evidências e deixa a comunidade formar a própria opinião. **Nós testamos. Você decide.** A plataforma não declara unilateralmente qual inteligência artificial é superior.

## Como os experimentos são conduzidos

- Em competições, todos os participantes recebem as mesmas condições descritas na página do experimento (prompt, prazo, ferramentas e regras).
- O prompt efetivamente utilizado é publicado na íntegra, com versão e hash SHA-256. Alterações posteriores geram novas versões; a versão original nunca é sobrescrita.
- Sempre que possível são registrados o commit da entrega, a versão submetida e a data. O commit mais recente de um repositório não é presumido como a versão da competição.
- Nomes de modelos, funcionalidades e tempos de desenvolvimento podem ser **informados pelo organizador**. Quando for o caso, isso é sinalizado. Tempos são aproximados e não medem qualidade.
- Materiais externos (sites, jogos, repositórios) podem mudar depois da publicação. Quando não é possível congelar ou verificar um material, essa limitação é indicada.
- Alterações relevantes depois da abertura de uma votação ficam registradas no histórico público do experimento.

## Imparcialidade

- A ordem dos participantes é aleatória para cada visitante.
- Todos os participantes usam a mesma estrutura de card e a mesma hierarquia visual.
- Não há recomendações automáticas de vencedores.
- Os resultados ficam ocultos até o encerramento da votação, por padrão. Essa proteção existe no servidor e no banco de dados, não apenas na interface.

## Votação popular {#votacao}

- É preciso entrar com uma conta para votar. Consultar o conteúdo não exige conta.
- **Um voto por conta autenticada, por experimento.** O voto não pode ser alterado nem excluído depois de confirmado.
- Só é possível votar entre a abertura e o encerramento, em participantes da própria votação e em experimentos não cancelados. Datas são registradas em UTC e exibidas no horário de Recife.
- Todas as regras são verificadas no servidor e no banco de dados, inclusive para requisições simultâneas.
- A equipe pode invalidar votos comprovadamente fraudulentos. Cada invalidação exige justificativa, fica registrada em auditoria e a quantidade de votos invalidados é divulgada no resultado.
- A equipe não pode criar votos, alterar votos individuais nem escolher vencedores.
- Não é obrigatório testar os projetos para votar, mas incentivamos uma avaliação responsável.

### Limitações

Nenhum sistema de votação online é imune a manipulações. **Um voto por conta autenticada não garante um voto por pessoa física.** O resultado representa a preferência da comunidade VERO LAB que participou da votação — não é um benchmark científico universal.

## Resultados

Após o encerramento são exibidos o total de votos válidos, os votos e o percentual de cada participante, a classificação, o vencedor (quando existe um único mais votado), empates e votos invalidados. Uma votação sem votos válidos não declara vencedor. As barras usam escala fixa de 0 a 100%.

## Ranking da comunidade {#ranking}

O ranking é calculado automaticamente a partir das votações encerradas. Ninguém edita posições manualmente.

- **Vitória:** participante com mais votos válidos, sem empate.
- **Empate:** dois ou mais participantes empatados na maior quantidade de votos. O empate é registrado para todos eles; nenhum vencedor é inventado.
- **Derrota:** demais participantes de uma votação encerrada com votos válidos.
- **Não contam como resultado válido:** experimentos em andamento, cancelados ou encerrados sem votos.
- Versões diferentes de um modelo são tratadas como modelos distintos.

**Ordenação:** (1) vitórias; (2) taxa de vitórias (vitórias ÷ experimentos válidos); (3) experimentos com resultado válido; (4) empates; (5) votos recebidos; (6) ordem alfabética. A coluna "Válidos" mostra o tamanho da amostra. Modelos com poucos experimentos devem ser interpretados com cautela.

## Auditoria

Ações administrativas relevantes (publicações, mudanças de regras e prazos, novas versões de prompts, substituição de materiais, invalidação de votos e alterações de permissões) são registradas com autor, origem, data e justificativa. Os registros são protegidos contra alterações por usuários comuns, mas não são apresentados como absolutamente invioláveis: o proprietário da infraestrutura mantém acesso privilegiado ao banco de dados.

## Medição de audiência

As métricas de audiência são estimativas, sem fingerprinting e sem cookies de rastreamento de terceiros. Visitantes e sessões são aproximados.
`;

export const PRIVACY_MD = `
Esta política descreve como o VERO LAB trata dados pessoais, considerando os princípios da Lei Geral de Proteção de Dados (LGPD). Ela está sujeita a revisão jurídica e pode ser atualizada; a data da última atualização fica no fim da página.

## Dados coletados

- **Conta (somente quem entra para votar):** identificador interno, e-mail, nome e foto de perfil fornecidos pelo provedor de login (Google) ou o e-mail usado no link de acesso.
- **Votos:** o participante escolhido, a votação e a data. Votos individuais **nunca** são exibidos publicamente.
- **Medição de audiência:** páginas visitadas, cliques em projetos e materiais, cópias e downloads de prompts, origem do tráfego (domínio de referência e parâmetros UTM) e um identificador aleatório de sessão guardado no próprio navegador (sessionStorage). Não coletamos endereço IP nessas métricas e não usamos fingerprinting.
- **Cookies:** cookies técnicos de sessão do login e um cookie funcional aleatório que define a ordem de exibição dos participantes.

## Finalidades

Permitir a votação com proteção contra votos duplicados, manter a conta do usuário, gerar estatísticas agregadas de uso e garantir a segurança e a auditoria da plataforma.

## Compartilhamento

Os dados são processados por fornecedores de infraestrutura: Supabase (banco de dados e autenticação), provedor de hospedagem (ex.: Vercel) e Google (quando o login com Google é usado). Não vendemos dados pessoais. Resultados e rankings públicos são sempre agregados e não identificam votantes.

## Retenção

Dados de conta são mantidos enquanto a conta existir. Ao excluir a conta, os dados pessoais são removidos ou desvinculados; o voto permanece apenas como contagem agregada anônima, para preservar a integridade de resultados já publicados. Eventos de audiência são mantidos de forma agregada.

## Direitos

Você pode solicitar acesso, correção ou exclusão dos seus dados. A exclusão pode ser solicitada em **Minha conta → Solicitar exclusão dos dados** ou pelo canal de contato.
`;

export const TERMS_MD = `
## Uso da plataforma

O VERO LAB é uma plataforma pública de experimentos com inteligência artificial. O conteúdo pode ser consultado sem cadastro. A conta é necessária apenas para votar e gerenciar os próprios dados.

## Votações

- Cada conta pode votar uma vez por experimento; o voto é definitivo.
- É proibido criar contas em massa, automatizar votos ou tentar manipular resultados. Contas abusivas podem ser bloqueadas e votos fraudulentos podem ser invalidados, com justificativa registrada.
- Os resultados representam a preferência da comunidade e não constituem avaliação técnica ou científica definitiva.

## Conteúdos e materiais

- Projetos, repositórios e materiais de terceiros pertencem aos respectivos autores e são disponibilizados para consulta e teste.
- Links externos levam a sites que não são controlados pelo VERO LAB.
- Os prompts publicados podem ser copiados para estudo e uso pessoal, citando a fonte quando possível.

## Responsabilidade

A plataforma é oferecida "no estado em que se encontra". Projetos de terceiros podem conter falhas, mudar ou ficar indisponíveis.

## Alterações

Estes termos podem ser atualizados. Mudanças relevantes serão indicadas nesta página.
`;
