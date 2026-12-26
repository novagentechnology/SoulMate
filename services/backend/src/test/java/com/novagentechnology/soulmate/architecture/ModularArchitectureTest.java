package com.novagentechnology.soulmate.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.SpringBootApplication;

class ModularArchitectureTest {

  private static final String BASE_PACKAGE = "com.novagentechnology.soulmate";

  private final JavaClasses productionClasses =
      new ClassFileImporter()
          .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
          .importPackages(BASE_PACKAGE);

  @Test
  void applicationEntryPointResidesInBasePackage() {
    classes()
        .that()
        .areAnnotatedWith(SpringBootApplication.class)
        .should()
        .resideInAPackage(BASE_PACKAGE)
        .check(productionClasses);
  }

  @Test
  void featureModulesShouldBeFreeOfCycles() {
    slices()
        .matching(BASE_PACKAGE + ".(*)..")
        .should()
        .beFreeOfCycles()
        .allowEmptyShould(true)
        .check(productionClasses);
  }

  @Test
  void domainShouldNotDependOnInfrastructureOrSpring() {
    noClasses()
        .that()
        .resideInAPackage("..domain..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("..infrastructure..", "org.springframework..")
        .allowEmptyShould(true)
        .check(productionClasses);
  }

  @Test
  void negativeFixtureDetectsModuleCycle() {
    JavaClasses fixtureClasses =
        new ClassFileImporter().importPackages(BASE_PACKAGE + ".architecture.fixtures.cycle");

    assertThatThrownBy(
            () ->
                slices()
                    .matching(BASE_PACKAGE + ".architecture.fixtures.cycle.(*)..")
                    .should()
                    .beFreeOfCycles()
                    .check(fixtureClasses))
        .isInstanceOf(AssertionError.class);
  }
}
