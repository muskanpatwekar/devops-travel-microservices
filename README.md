# Wayfarer – Travel Microservices Platform

A containerized travel application built using Node.js microservices and deployed on AWS EKS using Terraform, GitHub Actions, Amazon ECR, Kubernetes and Argo CD.

This project demonstrates end-to-end DevOps implementation, including infrastructure provisioning, CI/CD automation, GitOps deployments, persistent storage and Kubernetes monitoring.

---

## Architecture

<!-- ADD IMAGE: wayfarer-architecture.png -->
<!-- Add your final Draw.io AWS infrastructure architecture diagram here. -->

![Wayfarer Flow Diagram](Screenshots/flow-diagram.png)

![Wayfarer AWS Infrastructure Architecture](Screenshots/wayfarer-architecture.png)

## Technology Stack

| Category | Technologies |
|---|---|
| Cloud Platform | AWS |
| Infrastructure as Code | Terraform |
| Networking | Amazon VPC, Public/Private Subnets, Internet Gateway, NAT Gateway |
| Containerization | Docker |
| Container Registry | Amazon ECR |
| Orchestration | Amazon EKS, Kubernetes |
| CI/CD | GitHub Actions |
| GitOps | Argo CD |
| Database | PostgreSQL |
| Storage | Amazon EBS, EBS CSI Driver |
| Monitoring | Prometheus, Grafana, Alertmanager |

## Application Architecture

The application consists of one frontend and five backend microservices.

| Service | Port | Responsibility |
|---|---:|---|
| Frontend | 3000 | Web interface and API routing |
| Auth Service | 3001 | User registration, login and JWT authentication |
| Destination Service | 3002 | Destination listing, search and details |
| Booking Service | 3003 | Booking creation, listing and cancellation |
| Review Service | 3004 | Destination reviews and ratings |
| Wishlist Service | 3005 | Manage saved destinations |
| PostgreSQL | 5432 | Persistent application database |

The application uses a single PostgreSQL database named `travel`, containing five schemas:

- `auth`
- `destinations`
- `bookings`
- `reviews`
- `wishlist`

The Booking Service communicates with the Destination Service to retrieve destination pricing.

## AWS Infrastructure

The infrastructure is provisioned using reusable Terraform modules.

### Networking

- Custom AWS VPC.
- Public and private subnets across the configured availability zones.
- Internet Gateway for public subnet connectivity.
- NAT Gateway for outbound internet access from private subnets.
- Separate route tables for public and private subnets.

### Amazon EKS

- EKS cluster named `travel-eks`.
- Managed node group deployed in private subnets.
- Worker nodes use the configured EC2 instance type and scaling parameters.
- EKS cluster endpoint supports public and private access.
- Amazon EBS CSI Driver installed for persistent volume provisioning.

### Amazon ECR

Six ECR repositories are created for:

1. `frontend`
2. `auth-service`
3. `booking-service`
4. `destination-service`
5. `review-service`
6. `wishlist-service`

<!-- ADD IMAGE: eks-cluster.png -->
<!-- Screenshot: AWS EKS cluster overview. -->

![EKS Cluster](Screenshots/eks-cluster.png)

<!-- ADD IMAGE: eks-worker-nodes.png -->
<!-- Screenshot: EC2 worker nodes running in the EKS node group. -->

![EKS Worker Nodes](Screenshots/eks-worker-nodes.png)

## CI/CD Pipeline

GitHub Actions automates Docker image building, pushing images to Amazon ECR and updating Kubernetes manifests.

The workflow is defined in:

`.github/workflows/ci.yml`

### Pipeline Workflow

1. Developer pushes application changes to the `main` branch or manually triggers the workflow.
2. GitHub Actions checks out the repository.
3. AWS credentials are configured using GitHub repository secrets.
4. Docker images are built for all six services using a matrix strategy.
5. Images are tagged using the Git commit SHA.
6. Images are pushed to their respective Amazon ECR repositories.
7. After all six image-build jobs succeed, the `update-manifests` job updates the image tags in Kubernetes YAML files.
8. Updated manifests are committed and pushed to the GitHub repository.
9. Argo CD detects the Git repository changes and displays the application as OutOfSync.
10. After manual synchronization, Argo CD deploys the updated resources to EKS.

### GitHub Repository Secrets

Configure the following repository secrets under **Settings → Secrets and variables → Actions**.

| Secret | Purpose |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS authentication |
| `AWS_SECRET_ACCESS_KEY` | AWS authentication |
| `AWS_REGION` | AWS deployment region |
| `AWS_ACCOUNT_ID` | AWS account ID |

The workflow uses the GitHub-provided `GITHUB_TOKEN` to update the repository. The workflow grants the required `contents: write` permission.

<!-- ADD IMAGE: github-actions-pipeline.png -->
<!-- Screenshot: All six image-build jobs and update-manifests job completed successfully. -->

![GitHub Actions Pipeline](Screenshots/github-actions-pipeline.png)

<!-- ADD IMAGE: ecr-repositories.png -->
<!-- Screenshot: All six ECR repositories. -->

![Amazon ECR Repositories](Screenshots/ecr-repositories.png)

<!-- ADD IMAGE: ecr-images.png -->
<!-- Screenshot: Docker images pushed to ECR with commit SHA tags. -->


## Deployment on AWS EKS

### Prerequisites

Install and configure:

- AWS CLI
- Terraform
- kubectl
- Git
- Docker

Configure AWS CLI credentials before provisioning the infrastructure.

### Step 1: Clone the Repository

```bash
git clone https://github.com/muskanpatwekar/devops-travel-microservices.git

cd devops-travel-microservices
```

### Step 2: Provision Infrastructure Using Terraform

Navigate to the Infrastructure directory:

```bash
cd Infrastructure
```

Create the `terraform.tfvars` file with the required values for your VPC, subnet CIDRs, availability zones, EKS cluster, node group, instance types and ECR repositories.

The `terraform.tfvars` file is excluded from Git using `.gitignore`.

Initialize Terraform:

```bash
terraform init
```

Validate the Terraform configuration:

```bash
terraform validate
```

Review the infrastructure changes:

```bash
terraform plan -var-file="terraform.tfvars"
```

Provision the infrastructure:

```bash
terraform apply -var-file="terraform.tfvars"
```

Review the plan and confirm the apply operation.

Terraform provisions the VPC, networking components, EKS cluster, managed node group, ECR repositories, EBS CSI Driver, Argo CD and monitoring stack.

**Note:** Terraform creates the `argocd` and `monitoring` namespaces and installs the corresponding Helm releases. There is no need to create these namespaces manually.

**Possible Helm timeout:** Chart downloads may time out on slow networks. Once network connectivity is available, re-running `terraform apply` can complete the installation of the remaining resources.

<!-- ADD IMAGE: terraform-apply.png -->
<!-- Screenshot: Successful Terraform apply showing infrastructure creation. -->

![Terraform Apply](Screenshots/terraform-apply.png)

### Step 3: Trigger the GitHub Actions Pipeline

Navigate to your GitHub repository.

1. Open the **Actions** tab.
2. Select **Travel CI Pipeline**.
3. Click **Run workflow**.
4. Select the `main` branch.
5. Click **Run workflow**.

Wait for all six image-build matrix jobs to complete successfully.

The `update-manifests` job runs after all six image builds succeed.

It updates the image tags in:

```text
gitops/k8s/backend/
gitops/k8s/frontend/frontend.yml
```

The updated Kubernetes manifests are committed and pushed to GitHub.

### Step 4: Configure kubectl for EKS

Configure the local kubectl context to connect to the EKS cluster:

```bash
aws eks update-kubeconfig --name travel-eks --region us-east-1
```

Verify the cluster connection:

```bash
kubectl get nodes
```

### Step 5: Connect the GitHub Repository to Argo CD

**Important:** Complete this step before creating the Argo CD Application, especially when using a private GitHub repository.

Argo CD is already installed through Terraform.

First, access the Argo CD dashboard:

```bash
kubectl port-forward svc/argocd-server -n argocd 8080:80
```

Keep the terminal running.

Open:

```text
http://localhost:8080
```

Username:

```text
admin
```

Retrieve the initial admin password:

```bash
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d
```

Copy the password and log in to the Argo CD dashboard.

#### Connect the GitHub Repository

1. Navigate to **Settings → Repositories**.
2. Select **Connect Repo Using HTTPS**.
3. Enter your GitHub repository URL.
4. Enter your GitHub username.
5. Generate a Personal Access Token from GitHub.

To generate a token:

- Open GitHub Settings.
- Navigate to Developer settings.
- Select Personal access tokens.
- Generate a token with the necessary repository access permissions.
- Copy the generated token.

Use the token as the repository password in Argo CD.

Save and connect the repository.

For a private repository, ensure the token has permission to read the repository.

### Step 6: Create the Argo CD Application

Return to the repository root directory:

```bash
cd ..
```

Apply the Argo CD Application manifest:

```bash
kubectl apply -f gitops/argo-cd.yml
```

Check the application:

```bash
kubectl get applications -n argocd
```

The application is named `travel` and points to the GitHub repository's `main` branch and `gitops` directory.

### Step 7: Synchronize the Application

Navigate to **Applications → travel** in the Argo CD dashboard.

The application has already been created through:

```bash
kubectl apply -f gitops/argo-cd.yml
```

Argo CD reads the Kubernetes manifests from the connected GitHub repository.

Click the **Sync** button and confirm synchronization.

Argo CD deploys the resources defined in the `gitops` directory into the `travel` namespace.

Wait until the application resources show:

- Synced
- Healthy

The application uses manual synchronization. New Git changes require a manual Sync operation.

**Note:** Argo CD is responsible for managing the application resources from Git. Do not use `kubectl apply -f gitops/` as a replacement for Argo CD synchronization.

<!-- ADD IMAGE: argocd-application.png -->
<!-- Screenshot: Argo CD travel application showing Synced and Healthy. -->

![Argo CD Application](Screenshots/argocd-application.png)

<!-- ADD IMAGE: argocd-resource-tree.png -->
<!-- Screenshot: Argo CD application resource tree showing application components. -->

![Argo CD Resource Tree](Screenshots/argocd-resource-tree.png)

## Monitoring with Prometheus, Grafana and Alertmanager

The monitoring stack is installed through Terraform using the kube-prometheus-stack Helm chart.

All monitoring components run in the `monitoring` namespace.

### Step 1: Verify Grafana

Check the Grafana pod:

```bash
kubectl get pods -n monitoring | grep grafana
```

Verify that the pod is Running and all containers are Ready.

### Step 2: Access Grafana

Run:

```bash
kubectl port-forward svc/kube-prometheus-stack-grafana -n monitoring 3007:80
```

Open:

```text
http://localhost:3007
```

Login credentials:

```text
Username: admin
Password: prom-operator
```

If the default password does not work, retrieve the configured password from Kubernetes:

```bash
kubectl get secret kube-prometheus-stack-grafana -n monitoring -o jsonpath="{.data.admin-password}" | base64 -d; echo
```

### Step 3: View Prometheus Data Sources

In Grafana:

1. Navigate to Connections.
2. Open Data Sources.
3. Select Prometheus.

Prometheus is configured as the Grafana data source by the Helm chart.

### Step 4: Explore Kubernetes Dashboards

Open the following dashboards:

**Kubernetes / Compute Resources / Namespace (Pods)**

Select the `travel` namespace.

This dashboard allows you to monitor CPU and memory utilization of the application pods, including:

- Frontend
- Auth Service
- Destination Service
- Booking Service
- Review Service
- Wishlist Service
- PostgreSQL

You can also select the `argocd` namespace to view Argo CD components.

**Kubernetes / Compute Resources / Node (Pods)**

This dashboard provides resource utilization information for the Kubernetes nodes.

You can inspect CPU and memory usage across the worker nodes.

<!-- ADD IMAGE: grafana-travel-namespace.png -->
<!-- Screenshot: Grafana Namespace (Pods) dashboard with travel selected. -->

![Grafana Travel Namespace](Screenshots/grafana-travel-namespace.png)

<!-- ADD IMAGE: grafana-argocd-namespace.png -->
<!-- Screenshot: Grafana Namespace (Pods) dashboard with argocd selected. -->

![Grafana Argo CD Namespace](Screenshots/grafana-argocd-namespace.png)

### Step 5: Access Prometheus

Run:

```bash
kubectl port-forward svc/kube-prometheus-stack-prometheus -n monitoring 9090:9090
```

Open:

```text
http://localhost:9090
```

Use the Prometheus query interface to explore available metrics.

<!-- ADD IMAGE: prometheus-query.png -->
<!-- Screenshot: Prometheus UI showing a successful metric query and graph. -->

![Prometheus Query](Screenshots/prometheus-query.png)

### Step 6: Access Alertmanager

Alertmanager is also installed as part of the kube-prometheus-stack.

Run:

```bash
kubectl port-forward svc/kube-prometheus-stack-alertmanager -n monitoring 9093:9093
```

Open:

```text
http://localhost:9093
```

## Access the Travel Application

The frontend Service is configured as a Kubernetes ClusterIP Service.

To access the application locally, run:

```bash
kubectl port-forward svc/frontend -n travel 3000:3000
```

Open:

```text
http://localhost:3000
```

The frontend communicates with the backend microservices through their internal Kubernetes Services.

You can explore the application features:

- User registration and login.
- Browse and search travel destinations.
- Create and view bookings.
- Submit and view destination reviews.
- Save destinations to your wishlist.

You can generate application activity and observe the corresponding Kubernetes CPU and memory utilization in Grafana.

<!-- ADD IMAGE: travel-application.png -->
<!-- Screenshot: Actual travel website running through the EKS frontend port-forward. -->

![Travel Application](Screenshots/travel-application.png)

## Drift Detection Demonstration

Argo CD is configured with manual synchronization.

This provides an opportunity to demonstrate how Argo CD detects configuration drift between Git and the live Kubernetes cluster.

### Test Scenario

Delete the Auth Service deployment manually:

```bash
kubectl delete deployment auth-service -n travel
```

Navigate to the Argo CD dashboard.

The application will show an OutOfSync state because the live cluster no longer matches the desired state defined in Git.

Click **Sync** in Argo CD.

Argo CD compares the Git repository with the live cluster and recreates the deleted Auth Service deployment.

Verify:

```bash
kubectl get deployments -n travel
```
(Screenshots/delete-auth-service-deployment.png)
The Auth Service deployment should be recreated and return to a healthy state.

<!-- ADD IMAGE: argocd-drift-detection.png -->
<!-- Screenshot: Argo CD showing OutOfSync after deleting the Auth Service deployment. -->

![Argo CD Drift Detection](Screenshots/argocd-drift-detection.png)

<!-- ADD IMAGE: argocd-after-sync.png -->
<!-- Screenshot: Argo CD showing Synced and Healthy after manually clicking Sync. -->

![Argo CD After Sync](Screenshots/argocd-after-sync.png)

## Local Deployment Using Docker Compose

Apart from the AWS EKS deployment, the project also supports local deployment using Docker Compose.

The Compose configuration runs:

- Frontend
- Auth Service
- Destination Service
- Booking Service
- Review Service
- Wishlist Service
- PostgreSQL
- Prometheus
- Grafana

### Step 1: Clone the Repository

```bash
git clone https://github.com/muskanpatwekar/devops-travel-microservices.git

cd devops-travel-microservices
```

### Step 2: Configure Environment Variables

Create a `.env` file in the project root directory.

Add the following variables:

```env
PG_DB=travel
PG_USER=postgres
PG_PASSWORD=change-this-local-password
PG_DB_URL=postgres://postgres:change-this-local-password@postgres_db:5432/travel
```

Use the same password in `PG_PASSWORD` and the database URL.

The `.env` file is excluded from Git through `.gitignore`.

### Step 3: Start the Application

Build the images and start all containers:

```bash
docker compose up -d --build
```

Check running containers:

```bash
docker compose ps
```

View container logs:

```bash
docker compose logs -f
```

### Step 4: Access the Application

Frontend:

```text
http://localhost:3000
```

Grafana:

```text
http://localhost:3007
```

Grafana local Docker Compose credentials:

```text
Username: admin
Password: admin
```

Prometheus:

```text
http://localhost:9090
```

The local Grafana configuration provisions Prometheus as its data source.

### Step 5: Stop the Containers

```bash
docker compose down
```

To remove containers and their persistent volumes:

```bash
docker compose down -v
```

**Note:** The Docker Compose Prometheus configuration includes scrape targets for the application services. The application currently does not implement custom `/metrics` endpoints, so successful application-level Prometheus scraping requires adding instrumentation. The Kubernetes monitoring stack separately collects Kubernetes infrastructure and workload metrics.

## Challenges and What I Learned

During implementation, I encountered and resolved several issues:

- **Container-to-container communication:** Some services initially used `localhost` to communicate with other containers. I updated the service configurations to use Docker/Kubernetes Service names and environment variables so that services could communicate correctly within their respective networks.
- **Terraform and EKS access:** Terraform encountered an `Unauthorized` error when accessing the Kubernetes cluster. I corrected the cluster access configuration and permissions to allow Terraform to manage the required Kubernetes resources.
- **Kubernetes manifest image updates:** The `sed` command silently skipped an image update because a manifest contained an incorrect image name. I corrected the image reference to ensure the pipeline updates the intended image tags.
- **GitHub Actions push rejection:** The manifest update job encountered a rejected Git push when the remote branch had newer commits. I added `git pull --rebase origin main` before pushing the updated manifests.

## Future Improvements

The following improvements are planned:

- **Application exposure:** Configure AWS Load Balancer Controller with ALB Ingress, Route 53 and ACM for HTTPS access through a custom domain.
- **Secrets management:** Integrate AWS Secrets Manager to securely manage application credentials instead of storing them in Kubernetes manifests.
- **Database architecture:** Migrate PostgreSQL from the Kubernetes StatefulSet to Amazon RDS.
- **CI/CD authentication:** Replace long-lived AWS access keys in GitHub Actions with GitHub Actions OIDC federation and IAM roles.
- **Application monitoring:** Add custom `/metrics` endpoints using Prometheus instrumentation and configure ServiceMonitors for application-level metrics.
- **AI assistant:** Integrate the planned Amazon Bedrock-powered travel assistant. Implementation is currently blocked by the AWS account quota.

## Cost and Cleanup

AWS resources such as EKS, EC2 worker nodes and the NAT Gateway incur ongoing charges while running.

When you have finished testing the project, destroy the provisioned Terraform infrastructure to avoid unnecessary costs.

Navigate to the Infrastructure directory:

```bash
cd Infrastructure
```


Important fix: cleanup order

terraform destroy doesn't know about the EBS volume that the Postgres PVC created through the CSI driver, so the disk can be left behind and keep billing. Add this before the destroy command:

```bash
kubectl delete application travel -n argocd
kubectl delete pvc --all -n travel
```

Then wait a minute and run terraform destroy. Afterwards, check EC2, then Volumes for leftover disks and delete them. Without this, the VPC can also fail to delete.

```bash
terraform destroy -var-file="terraform.tfvars"
```

Review the proposed deletions and confirm the operation.

**Important:** Terraform destroy removes the resources managed by the Terraform configuration. Check for any separately created resources, retained ECR images or persistent data that may need additional cleanup.

## Project Structure

```text
devops-travel-microservices/
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── Infrastructure/
│   ├── main.tf
│   ├── providers.tf
│   ├── variables.tf
│   ├── outputs.tf
│   └── modules/
│       ├── vpc/
│       ├── eks/
│       ├── ecr/
│       └── argocd/
│
├── backend/
│   ├── auth-service/
│   ├── booking-service/
│   ├── destination-service/
│   ├── review-service/
│   ├── wishlist-service/
│   ├── prometheus/
│   ├── grafana/
│   └── init.sql
│
├── frontend/
│
├── gitops/
│   ├── argo-cd.yml
│   ├── namespace.yml
│   ├── secrets.yml
│   ├── kustomization.yaml
│   └── k8s/
│       ├── backend/
│       ├── database/
│       └── frontend/
│
├── docs/
│   └── images/
│
├── docker-compose.yml
├── package.json
└── README.md
```

## Key DevOps Implementations

- Provisioned AWS networking and EKS infrastructure using reusable Terraform modules.
- Configured public and private subnets with NAT Gateway connectivity.
- Created six Amazon ECR repositories for microservice images.
- Implemented GitHub Actions CI/CD using a matrix strategy for parallel Docker image builds.
- Automated Kubernetes manifest image-tag updates using GitHub Actions.
- Implemented GitOps deployment and manual synchronization using Argo CD.
- Deployed PostgreSQL using a Kubernetes StatefulSet and persistent EBS storage.
- Configured the AWS EBS CSI Driver for persistent volume provisioning.
- Installed Prometheus, Grafana and Alertmanager using Helm.
- Monitored Kubernetes workload and node resource utilization.
- Implemented Docker Compose for local application deployment.

## Author

**Muskan Patwekar**

GitHub: [muskanpatwekar](https://github.com/muskanpatwekar)