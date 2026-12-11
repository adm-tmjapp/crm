export const navItems = [
  { label: "Beneficios", href: "#beneficios" },
  { label: "Seguranca", href: "#seguranca" },
  { label: "Ganhos", href: "#ganhos" }
];

export const benefits = [
  {
    title: "Ganhos Reais",
    description:
      "Taxas mais leves e repasses claros para deixar mais dinheiro na mao de quem dirige.",
    icon: "payments"
  },
  {
    title: "Seguranca 24h",
    description:
      "Viagens monitoradas, suporte rapido e recursos de emergencia para operar com mais tranquilidade.",
    icon: "shield_person"
  },
  {
    title: "Flexibilidade Total",
    description:
      "Voce escolhe quando entrar online, onde rodar e como montar sua rotina.",
    icon: "schedule"
  }
];

export const testimonials = [
  {
    name: "Ricardo Santos",
    role: "Motorista ha 2 anos",
    text: "As taxas sao justas e hoje eu consigo planejar meu mes com muito mais previsibilidade."
  },
  {
    name: "Ana Oliveira",
    role: "Motorista ha 8 meses",
    text: "O suporte responde rapido e a operacao passa mais confianca para trabalhar em horarios de pico."
  },
  {
    name: "Marcos Lima",
    role: "Motorista ha 1 ano",
    text: "Consigo acompanhar meus ganhos e entender melhor o resultado do meu trabalho sem surpresa."
  }
];

export const faqs = [
  {
    question: "Como e quando posso receber?",
    answer:
      "Os repasses podem seguir a politica operacional vigente, com opcoes recorrentes e transparencia sobre valores."
  },
  {
    question: "Qual e o modelo de seguranca para motorista?",
    answer:
      "A operacao pode incluir validacao, monitoramento e fluxo de suporte para incidentes e situacoes de risco."
  },
  {
    question: "Quais documentos sao necessarios para cadastrar?",
    answer:
      "Normalmente CNH com EAR, documento do veiculo e comprovantes atualizados, sujeitos a validacao da operacao."
  },
  {
    question: "O TMJApp tem taxa fixa ou percentual?",
    answer:
      "A politica comercial pode variar por regiao, mas o posicionamento do produto e maximizar o ganho liquido do motorista."
  }
];

export const footerColumns = [
  {
    title: "Motoristas",
    items: ["Cadastro", "Beneficios", "Seguranca", "Ganhos"]
  },
  {
    title: "Empresa",
    items: ["Sobre", "Como funciona", "Politica", "Suporte"]
  },
  {
    title: "Conecte-se",
    items: ["Instagram", "Facebook", "LinkedIn", "WhatsApp"]
  }
];

function httpsLink(value: string | undefined, host: string, path: RegExp): string | undefined {
  try {
    const url = new URL(value || "");
    if (url.protocol !== "https:" || url.hostname !== host || url.username || url.password || url.port || !path.test(url.pathname)) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}


export const registrationStores = {
  driver: [
    { label: "Google Play", href: httpsLink(process.env.NEXT_PUBLIC_DRIVER_GOOGLE_PLAY_URL, "play.google.com", /^\/store\/apps\/details\/?$/) },
    { label: "App Store", href: httpsLink(process.env.NEXT_PUBLIC_DRIVER_APP_STORE_URL, "apps.apple.com", /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/) },
  ],
  passenger: [
    { label: "Google Play", href: httpsLink(process.env.NEXT_PUBLIC_PASSENGER_GOOGLE_PLAY_URL, "play.google.com", /^\/store\/apps\/details\/?$/) },
    { label: "App Store", href: httpsLink(process.env.NEXT_PUBLIC_PASSENGER_APP_STORE_URL, "apps.apple.com", /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/) },
  ],
};
