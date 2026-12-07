package fr.sogodogo.ged.demo;

import static org.assertj.core.api.Assertions.assertThat;

import fr.sogodogo.ged.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;

@IntegrationTest
class NoDemoDataTest {

    @Autowired ObjectProvider<DemoData> demoData;

    @Test
    void createsNoAccountOutsideTheDemoProfile() {
        assertThat(demoData.getIfAvailable()).isNull();
    }
}
