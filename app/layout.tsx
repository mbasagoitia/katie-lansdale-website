import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Cormorant_Garamond, Inter, Roboto } from "next/font/google";
import "./globals.css";
import Banner from "@/components/ui/banner/banner";
import Navigation from "@/components/ui/navigation/navigation";
import Footer from "@/components/ui/footer/footer";
import StudioAwareShell from "@/components/ui/StudioAwareShell";
import { getNavigationLabels, getSiteSettings } from "@/sanity/data/pages";
import {urlFor} from "@/sanity/lib/image";
import type {SanityImageSource} from "@sanity/image-url";
import type {CSSProperties} from "react";
import {stripeMode} from "@/lib/checkout/stripe-mode";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-cormorant" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const roboto = Roboto({ variable: "--font-roboto", subsets: ["latin"] });

export const viewport: Viewport = {themeColor: "#f5f1eb"};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()
  return {
    title: settings?.seoTitle || "Katie Lansdale | Violinist",
    description: settings?.seoDescription || "Discover violinist Katie Lansdale’s performances, recordings, teaching, and work with the Lions Gate Trio.",
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, navigationLabels] = await Promise.all([getSiteSettings(), getNavigationLabels()]);
  const stripUrl = settings?.rockArtStrip?.asset
    ? urlFor(settings.rockArtStrip as SanityImageSource).width(2400).auto("format").url()
    : "/images/art/home-rock-strata.png";
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${cormorant.variable} ${roboto.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" style={{"--rock-art-strip": `url(${JSON.stringify(stripUrl)})`} as CSSProperties}>
        <StudioAwareShell
          testCheckout={stripeMode() !== "live"}
          purchasesUnavailable={process.env.PUBLIC_LAUNCH_PENDING === "true"}
          banner={<Banner />}
          navigation={<Navigation siteTitle={settings?.siteTitle} tagline={settings?.tagline} labels={navigationLabels} />}
          footer={<Footer copyright={settings?.copyright} />}
        >{children}</StudioAwareShell>
      </body>
    </html>
  );
}
