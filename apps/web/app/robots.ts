import type { MetadataRoute } from "next";

// Só a página inicial e o login interessam a buscadores; as áreas logadas e a API ficam de fora.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/$", "/login"], disallow: ["/"] }],
  };
}
