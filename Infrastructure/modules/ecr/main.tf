variable "repositories" {
  type = list(string)
}

# Create an ECR repository for each microservice
resource "aws_ecr_repository" "repos" {
  for_each = toset(var.repositories)

  name         = each.value
  force_delete = true # Allow repository deletion even when it contains images

  # Automatically scan images when they are pushed
  image_scanning_configuration {
    scan_on_push = true
  }

  image_tag_mutability = "MUTABLE"
}