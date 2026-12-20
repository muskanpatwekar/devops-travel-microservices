# Create the VPC and networking infrastructure
module "vpc" {
  source = "./modules/vpc"

  vpc_name             = var.vpc_name
  vpc_cidr             = var.vpc_cidr
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  availability_zones   = var.availability_zones
  cluster_name         = var.cluster_name
}

# Provision the EKS cluster and worker nodes
module "eks" {
  source = "./modules/eks"

  cluster_name         = var.cluster_name
  node_group_name      = var.node_group_name
  instance_types       = var.instance_types
  desired_size         = var.desired_size
  min_size             = var.min_size
  max_size             = var.max_size
  public_subnet_cidrs  = module.vpc.public_subnet_ids
  private_subnet_cidrs = module.vpc.private_subnet_ids

}

# Create ECR repositories for application microservices
module "ecr" {
  source = "./modules/ecr"

  repositories = var.repositories
}

# Retrieve authentication token for the EKS cluster
data "aws_eks_cluster_auth" "eks" {
  name = module.eks.cluster_name
}

# Configure Kubernetes and Helm providers to connect to EKS
provider "kubernetes" {
  alias                  = "eks"
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
  token                  = data.aws_eks_cluster_auth.eks.token
}

provider "helm" {
  alias = "eks"

  kubernetes =  {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
    token                  = data.aws_eks_cluster_auth.eks.token
  }
}

# Deploy Argo CD into the EKS cluster using Helm
module "argocd" {
  source = "./modules/argocd"

  providers = {
    kubernetes = kubernetes.eks
    helm       = helm.eks
  }

  depends_on = [module.eks]
}