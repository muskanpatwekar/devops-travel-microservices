## VPC
vpc_name     = "travel-vpc"
vpc_cidr     = "10.0.0.0/16"
cluster_name = "travel-eks"

availability_zones = [
  "us-east-1a",
  "us-east-1b"
]

public_subnet_cidrs = [
  "10.0.1.0/24",
  "10.0.2.0/24"
]

private_subnet_cidrs = [
  "10.0.11.0/24",
  "10.0.12.0/24"
]

## EKS
node_group_name = "eks-node-group"

instance_types = ["m7i-flex.large"]

desired_size = 1
min_size     = 1
max_size     = 2

## ECR

repositories = ["frontend", "auth-service", "booking-service", "destination-service", "review-service", "wishlist-service","assistant-service"]
