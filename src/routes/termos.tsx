import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalBody, LegalSection } from "@/components/LegalSection";
import { PageHeader } from "@/components/ui-bits";
import { CONTACT_EMAIL, DISCLAIMER, RESPONSIBLE, TERMS_UPDATED, TERMS_VERSION } from "@/lib/legal";
import { fmtDay } from "@/lib/planner";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: pageTitle("Termos de Uso") },
      { name: "description", content: "Termos de uso do Reta Enem, em linguagem simples." },
      { property: "og:title", content: pageTitle("Termos de Uso") },
      { property: "og:type", content: "article" },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <div>
      <LegalBody
        header={
          <PageHeader
            title="Termos de Uso"
            subtitle={`Versão ${TERMS_VERSION}, atualizada em ${fmtDay(TERMS_UPDATED, { day: "numeric", month: "long", year: "numeric" })}`}
          />
        }
        intro={
          <p className="rounded-2xl bg-accent p-4 font-semibold text-accent-foreground">
            {DISCLAIMER}
          </p>
        }
      >
        <LegalSection title="O que é o Reta Enem">
          É um site gratuito de apoio aos estudos para o ENEM, feito como Trabalho de Conclusão de
          Curso pela {RESPONSIBLE}. Ele monta um cronograma, sugere questões, revisões e aulas e
          mostra o seu desempenho.
        </LegalSection>
        <LegalSection title="Sem garantia de resultado">
          O plano, as metas, os níveis e as notas mostradas no app são estimativas para orientar o
          estudo. Eles não são oficiais e não preveem a nota do ENEM. Datas e regras da prova devem
          ser sempre conferidas no edital do Inep.
        </LegalSection>
        <LegalSection title="Como usar">
          Use o site para estudar, de forma pessoal e educacional. Não tente atrapalhar o
          funcionamento do site nem copiar o conteúdo para vender.
        </LegalSection>
        <LegalSection title="Conteúdo">
          As explicações e as questões autorais foram escritas pela equipe e revisadas antes de
          entrar. Questões de provas reais pertencem às instituições que as aplicaram e só aparecem
          com a fonte e quando o uso é permitido. Veja{" "}
          <Link to="/creditos" className="font-semibold text-primary">
            Créditos e fontes
          </Link>
          . Se encontrar um erro, avise a equipe.
        </LegalSection>
        <LegalSection title="Links para outros sites">
          As aulas e os resumos abrem em outros sites, como o YouTube. Esses sites têm regras
          próprias, e o Reta Enem não controla o conteúdo deles.
        </LegalSection>
        <LegalSection title="Conta (opcional)">
          A conta serve para guardar o seu progresso e usar o app em mais de um aparelho. Use um
          apelido sem o seu nome completo e sem palavras ofensivas; a equipe pode trocar apelidos
          impróprios. Guarde a sua senha e não a compartilhe. Menores de 18 anos precisam da
          autorização de um responsável para que o progresso seja salvo no servidor. Você pode
          excluir a conta a qualquer momento, pelo Perfil.
        </LegalSection>
        <LegalSection title="Ranking (só com conta)">
          Com a conta, as questões respondidas no app valem pontos num ranking em que os outros
          alunos veem só o seu apelido, o avatar e os pontos. Quem calcula os pontos é o servidor.
          Vale jogar limpo: usar programas, respostas automáticas ou outras contas para ganhar
          pontos é proibido. Respostas rápidas demais ou acima dos limites valem 0 ponto, e a equipe
          pode tirar do ranking quem trapacear. Você pode escolher não aparecer no ranking. O
          ranking é só um incentivo: não vale nota nem prêmio.
        </LegalSection>
        <LegalSection title="Mensagens e lembretes">
          Os botões "Reportar erro" e "Dar sugestão" servem para avisar a equipe sobre problemas e
          ideias; use com respeito e sem dados pessoais. Mensagens ofensivas ou em massa podem ser
          apagadas. Os lembretes por e-mail são opcionais e podem ser desligados a qualquer momento,
          pelo link do e-mail ou pelo Perfil.
        </LegalSection>
        <LegalSection title="Turmas, professores e curadoria (só com conta)">
          Ao entrar numa turma, você concorda que o professor dela veja o resumo do seu estudo
          descrito na Política de Privacidade; você pode sair quando quiser. Professores, curadores
          e administradores recebem o papel da equipe do Reta Enem e se comprometem a usar os
          painéis só para fins educativos, sem copiar ou divulgar dados dos alunos e sem expor
          ninguém. O papel pode ser retirado a qualquer momento.
        </LegalSection>
        <LegalSection title="Seus dados">
          Sem conta, o seu progresso fica salvo só neste aparelho; com conta, uma cópia fica no
          servidor. Veja os detalhes na{" "}
          <Link to="/privacidade" className="font-semibold text-primary">
            Política de Privacidade
          </Link>
          . Sem conta, se você limpar os dados do navegador ou trocar de aparelho, o progresso não
          vem junto.
        </LegalSection>
        <LegalSection title="Mudanças">
          Estes termos podem mudar quando o app ganhar novidades. Quando a mudança for importante, o
          app pede um novo aceite.
        </LegalSection>
        <LegalSection title="Contato">
          Dúvidas ou pedidos: escreva para{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary">
            {CONTACT_EMAIL}
          </a>
          .
        </LegalSection>
      </LegalBody>
    </div>
  );
}
