import Header from '@/components/landing/Header';
import MemoryStory from '@/components/landing/MemoryStory';
import SandboxBand from '@/components/landing/SandboxBand';
import ProductSections from '@/components/landing/ProductSections';
import Closing from '@/components/landing/Closing';
import styles from '@/components/landing/Landing.module.css';
import theme from '@/components/landing/Theme.module.css';

export default function LandingPage() {
    return (
        <main className={`${styles.landingPage} ${theme.adaptive}`}>
            <Header wide />
            {/* Why the memory works the way it does, told by one particle brain. */}
            <MemoryStory />
            <SandboxBand />
            {/* Three products the visitor navigates between:
                the framework, agents we host, and memory we host. */}
            <ProductSections />
            <Closing />
        </main>
    );
}
