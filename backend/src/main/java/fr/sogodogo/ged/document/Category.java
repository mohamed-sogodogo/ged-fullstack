package fr.sogodogo.ged.document;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "categories")
class Category {

    @Id
    private Long id;

    private String name;
    private String color;

    protected Category() {}

    String getName() {
        return name;
    }

    String getColor() {
        return color;
    }
}
